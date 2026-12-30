// Der Platz am Abend, ohne Browser: Klickziele und die Ansicht der Schattenbilder. Gerechnet wird mit den Kästen aus base.json.
import assert from "node:assert/strict";
import test from "node:test";
import { Matrix4, PerspectiveCamera, Ray, Vector3, Box3 } from "three/webgpu";
import { GAMES } from "../../tools/lib/games.mjs";
import { loadGame } from "./loadGame.ts";
import { METERS_PER_UNIT as U } from "./roomFrame.ts";
import { followed, standardView } from "./standardView.ts";

type P = [number, number, number];
const { worlds, content } = loadGame(GAMES.kapitel3), world = worlds.get("platz-abend")!, room = content.rooms.get("platz-abend")!.def;

/** Kopf und Füße der Figuren an ihren Plätzen (m) */
const TALL = 1.6;
const people = Object.fromEntries(room.characters!.map((c) => [c.character, [c.x * U, 0, c.y * U] as P]));
const GUTTA = people["cognitio-gutta-professor"]!, ASSENTIOR = people["assentior-atramentum"]!;
const standing = (id: string): P => { const { walkTo } = room.characters!.find((c) => c.character === id)!; return [walkTo.x * U, 0, walkTo.y * U]; };
/** Hier spricht Vita mit Gutta */
const VITA = standing("cognitio-gutta-professor");

type Body = { asset: string; hotspot: string | undefined; toBox: Matrix4; box: Box3; corners: Vector3[]; middle: Vector3 };
const bodies: Body[] = world.assets.flatMap(({ id, at = [0, 0], grey = [] }) => grey.filter((g) => !["stein-1", "stein-2", "stein-3", "frueher"].includes(g.part ?? "")).map((g): Body => {
  const place = new Matrix4().makeRotationY(((g.turn ?? 0) * Math.PI) / 180).setPosition(at[0] * U + g.at[0], g.at[1], at[1] * U + g.at[2]), [w, h, d] = g.box.map((v) => v / 2) as P;
  const corners = [-w, w].flatMap((x) => [-h, h].flatMap((y) => [-d, d].map((z) => new Vector3(x, y, z).applyMatrix4(place))));
  return { asset: id, hotspot: g.hotspot, toBox: place.clone().invert(), box: new Box3(new Vector3(-w, -h, -d), new Vector3(w, h, d)), corners, middle: new Vector3().applyMatrix4(place) };
}));

/** Der erste Kasten auf dem Weg von `from` nach `to` */
function firstHit(from: Vector3, to: Vector3, among = bodies): Body | undefined {
  let best: Body | undefined, near = Infinity;
  for (const b of among) {
    const a = from.clone().applyMatrix4(b.toBox), ray = new Ray(a, to.clone().applyMatrix4(b.toBox).sub(a).normalize()), hit = ray.intersectBox(b.box, new Vector3());
    if (hit && hit.distanceTo(a) < near) { near = hit.distanceTo(a); best = b; }
  }
  return best && near < from.distanceTo(to) + 0.5 ? best : undefined;
}

function cameraOf({ position, target, fov }: { position: readonly number[]; target: readonly number[]; fov: number }): PerspectiveCamera {
  const c = new PerspectiveCamera(fov, 16 / 9, 0.1, 100);
  c.position.set(...(position as P)); c.lookAt(new Vector3(...(target as P))); c.updateMatrixWorld();
  return c;
}
const standard = (x: number) => { const view = standardView(world); return cameraOf({ ...view, ...followed(view, [x / U, 1200]) }); };
const inside = (p: Vector3) => Math.abs(p.x) < 1 && Math.abs(p.y) < 1 && p.z < 1;
const head = ([x, , z]: P) => new Vector3(x, TALL, z);

test("FA-E-31: Aus der Ansicht des Abendplatzes trifft ein Klick jedes Ziel, das im Bild liegt", () => {
  const targets = Object.keys(room.hotspots!), seen = new Set<string>();
  for (const x of [2.5, 6, 10]) {
    const camera = standard(x);
    for (const id of targets) {
      const own = bodies.filter((b) => b.hotspot === id), shown = own.filter((b) => inside(b.middle.clone().project(camera)));
      if (!shown.length) continue;
      assert.ok(shown.some((b) => [...b.corners.map((c) => c.clone().lerp(b.middle, 0.1)), b.middle].some((p) => inside(p.clone().project(camera)) && firstHit(camera.position, p)?.hotspot === id)), `${id} ist von x ${x} aus verdeckt`);
      seen.add(id);
    }
  }
  assert.deepEqual([...seen].sort(), targets.sort());
});

test("FA-E-79: Bei den Schattenbildern am Abendplatz sind weder Figuren noch Stadt noch Ring zu sehen, und die Fläche ist ganz im Bild", () => {
  const camera = cameraOf(world.cameras.schattenbild!), below = (p: Vector3) => p.applyMatrix4(camera.matrixWorldInverse).z > 0 || p.applyMatrix4(camera.projectionMatrix).y < -1;
  for (const b of bodies) for (const c of b.corners) assert.ok(below(c.clone()), `${b.asset} ist im Bild`);
  // Die Türme der Stadt reichen bis 5,9 m, höher als ihr Kasten
  for (const p of [head(GUTTA), head(ASSENTIOR), head(VITA), new Vector3(-8, 5.9, -31.7), new Vector3(-8, 5.9, -39)]) assert.ok(below(p.clone()), p.toArray().join("/"));
  const looks = Object.values(world.epilogs);
  assert.ok(looks.length > 0);
  for (const { position: [x, y, z], size: [w, h], camera: name } of looks) {
    assert.equal(name, "schattenbild");
    for (const sx of [-0.5, 0.5]) for (const sy of [-0.5, 0.5]) assert.ok(inside(new Vector3(x + sx * w, y + sy * h, z).project(camera)));
  }
});
