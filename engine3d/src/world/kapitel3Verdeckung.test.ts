// Klickziele in Kapitel 3 hinter anderen Klickkörpern, ohne Browser: Figuren gehen beim Klicken immer vor, sonst gewinnt der vordere
// Körper (src/input/pick.ts). Geprüft sind Graukästen, keine fertigen Assets. Eine Figur zählt als Säule, Vita gar nicht.
import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";
import { BoxGeometry, Mesh, PerspectiveCamera, Raycaster, Vector3 } from "three/webgpu";
import { placementsOf } from "@engine/core/scene/placement.ts";
import { isVisible } from "@engine/core/state/conditions.ts";
import { ROOT } from "../../tools/lib/alias.mjs";
import { GAMES } from "../../tools/lib/games.mjs";
import { playWay, readWays } from "../../tools/lib/ways.mjs";
import { loadGame } from "./loadGame.ts";
import { METERS_PER_UNIT as U } from "./roomFrame.ts";
import type { Room3D } from "./schema.ts";
import { followed, viewAt } from "./standardView.ts";

type Spot = [number, number];
type Scene = { key: string; world: Room3D; boxes: Mesh[]; figures: Mesh[]; spots: Map<string, Spot> };
/** So viel eines Ziels muss von irgendeinem Platz aus frei liegen. */
const MIN_FREE = 0.2;
const STEPS = [-0.45, -0.2, 0, 0.2, 0.45], FIGURE = [0.6, 1.7, 0.6] as const;
const game = loadGame(GAMES.kapitel3);

function body(target: string, size: readonly number[], at: readonly number[], turn = 0): Mesh {
  const mesh = new Mesh(new BoxGeometry(size[0], size[1], size[2]));
  mesh.position.set(at[0]!, at[1]!, at[2]!);
  mesh.rotation.y = (turn * Math.PI) / 180;
  mesh.userData.target = target;
  mesh.updateMatrixWorld();
  return mesh;
}

const boxesOf = (world: Room3D, shown: ReadonlySet<string>) => world.assets.flatMap(({ at = [0, 0], elevation = 0, rotationY = 0, grey = [] }) => grey.flatMap(({ box, at: [x, y, z], hotspot }) => {
  if (!hotspot || !shown.has(hotspot)) return [];
  const local = new Vector3(x, y, z).applyAxisAngle(new Vector3(0, 1, 0), (rotationY * Math.PI) / 180);
  return [body(hotspot, box, [at[0] * U + local.x, elevation + local.y, at[1] * U + local.z], rotationY)];
}));

/** Jede Szene der Wege einmal: Raum, sichtbare Klickziele, Plätze der Figuren */
function scenes(): Scene[] {
  const found = new Map<string, Scene>();
  for (const { name, way } of readWays(path.join(ROOT, "kapitel3/wege"))) playWay(game, way, ({ room, flags, inventory }, step) => {
    const { def } = game.content.rooms.get(room)!, world = game.worlds.get(room)!, state = { flags: new Set(flags), inventory: new Map(Object.entries(inventory)) };
    const hotspots = Object.entries(def.hotspots ?? {}).filter(([, h]) => isVisible(h.visibleIf, state)), figures = placementsOf(def, state);
    const key = JSON.stringify([room, hotspots.map(([id]) => id), figures.map(({ character, x, y }) => [character, x, y])]);
    if (found.has(key)) return;
    found.set(key, {
      key: `${room} (${name}, Schritt ${step + 1})`, world, boxes: boxesOf(world, new Set(hotspots.map(([id]) => id))),
      figures: figures.map(({ character, x, y }) => body(character, FIGURE, [x * U, FIGURE[1] / 2, y * U])),
      spots: new Map(hotspots.map(([id, { walkTo }]) => [id, [walkTo.x, walkTo.y] as Spot])),
    });
  });
  return [...found.values()];
}

/** Anteil der Punkte von `box`, die im Bild liegen und auf die ein Klick auch `box` trifft */
function freeShare({ world, boxes, figures }: Pick<Scene, "world" | "boxes" | "figures">, box: Mesh, player: Spot): number {
  const view = viewAt(world, player), { position, target } = followed(view, player), camera = new PerspectiveCamera(view.fov, 16 / 9), ray = new Raycaster();
  camera.position.set(...position);
  camera.lookAt(new Vector3(...target));
  camera.updateMatrixWorld();
  const { width, height, depth } = (box.geometry as BoxGeometry).parameters;
  const points = STEPS.flatMap((x) => STEPS.flatMap((y) => STEPS.map((z) => box.localToWorld(new Vector3(x * width, y * height, z * depth)))));
  const free = points.filter((point) => {
    const seen = point.clone().project(camera);
    if (Math.abs(seen.x) > 1 || Math.abs(seen.y) > 1 || seen.z > 1) return false;
    ray.set(camera.position, point.clone().sub(camera.position).normalize());
    return !ray.intersectObjects(figures).length && ray.intersectObjects(boxes)[0]?.object.userData.target === box.userData.target;
  });
  return free.length / points.length;
}

/** Ziele, die von keinem Platz im Raum aus frei liegen */
function covered(scene: Scene): string[] {
  const best = new Map<string, number>();
  for (const box of scene.boxes) {
    const id = box.userData.target as string;
    for (const spot of [scene.spots.get(id)!, ...scene.spots.values()]) {
      if ((best.get(id) ?? 0) >= MIN_FREE) break;
      best.set(id, Math.max(best.get(id) ?? 0, freeShare(scene, box, spot)));
    }
  }
  return [...best].filter(([, share]) => share < MIN_FREE).map(([id, share]) => `${scene.key}: ${id} ${Math.round(share * 100)} %`);
}

test("FA-E-86: In keiner Szene von Kapitel 3 liegt ein Klickziel hinter Figuren oder anderen Klickzielen", () => {
  const all = scenes();
  assert.ok(all.length >= 40, `nur ${all.length} Szenen`);
  assert.deepEqual(all.flatMap(covered), []);
});

test("FA-E-86: Ein Klickziel hinter einer Figur oder einem größeren Kasten fällt auf", () => {
  const { world } = scenes().find(({ key }) => key.startsWith("rampe"))!, small = body("klein", [0.4, 0.4, 0.4], [3.5, 0.3, 1]), spots = new Map<string, Spot>([["klein", [700, 900]]]);
  const found = (more: Partial<Scene>) => covered({ key: "probe", world, boxes: [small], figures: [], spots, ...more }).length;
  const wall = body("wand", [3, 3, 0.1], [3.5, 1.5, 3]);
  assert.deepEqual([found({}), found({ boxes: [small, wall] }), found({ figures: [body("figur", FIGURE, [3.5, 0.85, 1.6])] })], [0, 1, 1]);
});
