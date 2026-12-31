// Vier Ansichten aus der Abnahme von Kapitel 2, gerechnet aus den Daten: Halle nachts, Platz beim Gebet, Plakette im Krankenflügel, Kiste im Zimmer.
import assert from "node:assert/strict";
import test from "node:test";
import { PerspectiveCamera, Vector3 } from "three/webgpu";
import type { GameState } from "@engine/core/runtime/state.ts";
import { placementsOf } from "@engine/core/scene/placement.ts";
import type { Walkthrough } from "@engine/core/walkthrough/steps.ts";
import { GAMES } from "../../tools/lib/games.mjs";
import { playWay } from "../../tools/lib/ways.mjs";
import { nearWanted } from "../features/director/nearPlace.ts";
import { loadGame } from "./loadGame.ts";
import { METERS_PER_UNIT as U } from "./roomFrame.ts";

const game = loadGame(GAMES.kapitel2!), { worlds, content } = game;
type Spot = Pick<GameState, "player" | "flags" | "inventory">;
type View = { position: readonly number[]; target: readonly number[]; fov: number };
const PLAYER = "player", FABULA = "fabula-membrana-bibliothekarin", HAUSMEISTER = "domus-lignum-hausmeister", REGINA = "regina-aurum-zimmerpartnerin";

/** Spielstand nach dem Schritt, der auf `item` oder `option` und `target` passt */
function stateAfter(match: (step: Record<string, unknown>) => boolean): Spot {
  const way = game.files["content/walkthrough.json"] as Walkthrough, last = way.steps.findIndex((s) => match(s as Record<string, unknown>));
  assert.ok(last >= 0, "Schritt fehlt im Lösungsweg");
  type Seen = { flags: string[]; inventory: Record<string, number>; player: GameState["player"] };
  let found: Seen | undefined;
  playWay(game, { ...way, schemaVersion: 1, expect: { flags: [], items: [], without: [], ended: true } }, (s: Seen, i: number) => { if (i === last) found = structuredClone(s); });
  const { flags, inventory, player } = found!;
  return { player, flags: new Set(flags), inventory: new Map(Object.entries(inventory)) };
}

/** Wer mit dem Kopf im Bild steht, von links nach rechts mit seinem Platz darin (-1 bis 1) */
function seen(room: string, { position, target, fov }: View, state: Pick<GameState, "flags" | "inventory">, player: readonly [number, number]): [string, number][] {
  const camera = new PerspectiveCamera(fov, 16 / 9, 0.1, 60), people = placementsOf(content.rooms.get(room)!.def, state).map((c) => [c.character, c.x, c.y] as const);
  camera.position.set(position[0]!, position[1]!, position[2]!); camera.lookAt(new Vector3(...target)); camera.updateMatrixWorld(true);
  return [[PLAYER, ...player] as const, ...people].map(([id, x, y]) => [id, new Vector3(x * U, 1.4, y * U).project(camera)] as const).filter(([, at]) => Math.abs(at.x) < 1.05 && at.z < 1).map(([id, at]): [string, number] => [id, at.x]).sort((a, b) => a[1] - b[1]);
}
const firstView = (room: string, scene: string) => { const path = worlds.get(room)!.scenes[scene]?.shots[0]?.path; assert.ok(Array.isArray(path), `${room}: „${scene}“ hat keine eigene Einstellung`); return path[0] as View; };

test("FA-E-41: Bei „Eine steht.“ steht auf dem Platz nur die Bibliothekarin im Bild, der Hausmeister kommt mit seinem Satz dazu", () => {
  const [first, second] = content.cutscenes.get("r10-gebet")!.steps, scene = worlds.get("platz")!.scenes["r10-gebet"];
  assert.deepEqual([first, second].map((s) => s?.type === "say" && s.text), ["Eine steht.", "Neben ihr der Hausmeister."]);
  const state = stateAfter((s) => s.do === "choose" && s.option === "hier"), { x, y } = placementsOf(content.rooms.get("platz")!.def, state).find((c) => c.character === FABULA)!.walkTo;
  assert.deepEqual(seen("platz", firstView("platz", "r10-gebet"), state, [x, y]).map(([id]) => id), [FABULA]);
  assert.deepEqual(scene!.marks, { daneben: { when: { says: PLAYER, nth: 2 } } });
  assert.deepEqual(seen("platz", worlds.get("platz")!.cameras.standard!, state, [x, y]).map(([id]) => id), [HAUSMEISTER, PLAYER, FABULA]);
});

test("FA-E-41: Die nahe Ansicht der Plakette steht bis zum letzten Satz und löst sich dann von selbst", () => {
  const world = worlds.get("krankenfluegel")!, { def } = content.rooms.get("krankenfluegel")!, after = stateAfter((s) => s.do === "useItem" && s.target === "hotspot-plakette");
  assert.equal(nearWanted(world, def, after, "plakette"), undefined);
  assert.deepEqual(world.scenes["r08-plakette"]?.shots.map((shot) => shot.path), ["plakette"], "auch wer schnell klickt, sieht die blanke Plakette");
  const READ = "k2.r08.plakette-gelesen", [branch] = content.cutscenes.get("r08-plakette")!.steps;
  assert.ok(branch?.type === "if" && branch.else);
  assert.deepEqual(branch.else.at(-1), { type: "setFlag", flag: READ });
  assert.equal(nearWanted(world, def, { ...after, flags: new Set([...after.flags].filter((f) => f !== READ)) }, "plakette"), "plakette");
});

test("FA-E-41: Vor der Kiste stehen Vita und Regina beide frei im Bild", () => {
  const { spawns = {} } = content.rooms.get("zimmer")!.def, door = spawns["von-korridor"]!, state = stateAfter((s) => s.do === "interact" && s.target === "hotspot-kiste");
  const people = seen("zimmer", firstView("zimmer", "r04-kiste"), state, [door.x, door.y]);
  assert.deepEqual(people.map(([id]) => id), [PLAYER, REGINA]);
  assert.ok(people.every(([, x]) => Math.abs(x) < 0.7), JSON.stringify(people));
});

test("FA-E-41, FA-E-83: Nachts in der Halle liegt das Flugblatt hinter keinem Kopf", () => {
  const { assets, cameras } = worlds.get("halle")!, paper = assets.find((a) => a.id === "halle-flugblatt")!, [x, z] = paper.at!, half = paper.grey![0]!.box[0] / 2, low = paper.elevation!;
  const at = placementsOf(content.rooms.get("halle")!.def, stateAfter((s) => s.do === "useItem" && s.item === "schattentinktur" && s.target === "fides-stannum-neuer-freund")).find((c) => c.character === "fides-stannum-neuer-freund")!;
  const HEADS = [[at.walkTo.x * U, at.walkTo.y * U], [at.x * U, at.y * U]] as const, RADIUS = 0.17, TOP = 1.62;
  /** Wo Seiten und Scheitel eines Kopfes auf der Wand mit dem Flugblatt landen */
  const behind = ({ position: [cx, cy, cz] }: View) => HEADS.filter(([hx, hz]) => { const k = (cz! - z! * U) / (cz! - hz), mid = cx! + (hx - cx!) * k; return Math.abs(mid - x! * U) < half + RADIUS * k && cy! + (TOP - cy!) * k > low; });
  const views = Object.entries(cameras).filter(([name]) => name.startsWith("gespraech-r09-"));
  assert.equal(views.length, 8);
  for (const [name, view] of views) assert.deepEqual(behind(view as View), [], name);
  assert.equal(behind({ position: [7.45, 1.5, 3.1], target: [8, 1.36, 1.3], fov: 30 }).length, 1, "die alte Ansicht fällt auf");
});
