// Kamera der Szenen am echten Pult, ohne Spielkern (FA-E-41).
import assert from "node:assert/strict";
import test from "node:test";
import { Vector3 } from "three";
import { GAMES } from "../../../../tools/lib/games.mjs";
import { loadGame } from "../../../world/loadGame.ts";
import { createRoomFrame } from "../../../world/roomFrame.ts";
import type { Room3D } from "../../../world/schema.ts";
import type { Scene } from "../../../world/sceneSchema.ts";
import { createDesk } from "../desk.ts";
import { createSceneRide } from "./sceneRide.ts";
import type { Part } from "./turns.ts";

const world = { frame: { position: [0, 0, 0], rotationY: 0 }, cameras: {} } as unknown as Room3D, place = { frame: createRoomFrame(world.frame), world };
const scene: Scene = { on: "cutscene", shots: [{ path: [{ t: 0, position: [4, 1.6, 7], target: [6, 1.2, 1], fov: 28 }] }] };

function setup() {
  let ms = 0, asked = 0, broken = false;
  const home = () => ({ position: new Vector3(3, 1.9, 9), target: new Vector3(3, 1.3, 1), fov: 34 });
  const desk = createDesk(() => { asked++; if (broken) throw new Error("Probe"); return home(); }), ride = createSceneRide(desk, () => ms, home, () => false, () => 16 / 9);
  return {
    desk, ride, breakHome() { broken = true; }, mendHome() { broken = false; },
    begin() { const begin = ms, part = { id: "probe", room: "hof", scene, begin, time: () => (ms - begin) / 1000, anchors: { timeOf: () => 0, reached: () => [], dispose() {} } } satisfies Part; ride.begin(part, place, false); },
    /** Wie oft das Bild der Folgekamera je Bild gerechnet wird */
    frame(sec: number) { ms += sec * 1000; ride.update(); asked = 0; desk.update(sec); return asked; },
  };
}

test("FA-E-41: wirft die Rechnung der Rückfahrt, wird der Platz am Pult trotzdem frei", () => {
  const { desk, ride, begin, frame, breakHome, mendHome } = setup();
  begin();
  for (let i = 0; i < 120; i++) frame(1 / 60);
  assert.equal(desk.owner, "szene");
  breakHome();
  assert.throws(() => ride.release(false), /Probe/);
  mendHome();
  assert.deepEqual([ride.held, desk.owner], [false, undefined]);
  frame(1 / 60);
});

test("FA-E-41: über mehreren laufenden Rückfahrten rechnet jedes Bild jede davon nur einmal", () => {
  const { ride, begin, frame } = setup(), asked: number[] = [];
  for (let n = 0; n < 5; n++) {
    begin();
    for (let i = 0; i < 30; i++) frame(1 / 60);
    asked.push(frame(1 / 60));
    ride.release(false);
    for (let i = 0; i < 6; i++) frame(1 / 60);
  }
  assert.ok(asked.every((count, n) => count <= 2 * n + 2), `Folgekamera je Bild: ${asked.join(", ")}`);
});

/** Spielt `box-geben` und schließt das Gespräch `cura-box` an. `hits`: Sekunden, zu denen eine Marke erreicht ist. Zurück kommt der Bildwinkel je Zeitpunkt. */
function handover(calm: boolean, times: readonly number[], hits: Record<string, number> = {}): number[] {
  const yard = loadGame(GAMES.hauptspiel!).worlds.get("vorplatz")!, spot = { frame: createRoomFrame(yard.frame), world: yard }, home = () => ({ position: new Vector3(3, 1.9, 9), target: new Vector3(3, 1.3, 1), fov: 34 });
  let ms = 0, fov = 0;
  const desk = createDesk(home), ride = createSceneRide(desk, () => ms, home, () => calm, () => 16 / 9);
  const part = (id: string): Part => { const begin = ms, time = () => (ms - begin) / 1000; return { id, room: "vorplatz", scene: yard.scenes[id]!, begin, time, anchors: { timeOf: (mark) => (mark === undefined ? 0 : hits[mark]), reached: () => [], dispose() {} } }; };
  const run = (sec: number) => { for (let i = 0; i < Math.round(sec * 60); i++) { ms += 1000 / 60; ride.update(); ({ fov } = desk.update(1 / 60)); } };
  ride.begin(part("box-geben"), spot, false);
  run(2.2);
  ride.begin(part("cura-box"), spot, true);
  return times.map((t, i) => { run(t - (times[i - 1] ?? 0)); return fov; });
}
const near = (a: number, b: number) => Math.abs(a - b) < 0.05;

test("FA-E-41: mit „Bewegung verringern“ bleibt bei „Eins noch.“ das Bild mit der ganzen Box stehen, die Nahaufnahme kommt, wenn Cura sie hinhält", () => {
  const [first, second] = (["box-geben", "cura-box"] as const).map((id) => (loadGame(GAMES.hauptspiel!).worlds.get("vorplatz")!.scenes[id]!.shots[0]!.path as { fov: number }[]).at(-1)!.fov) as [number, number];
  const seen = handover(true, [0.1, 1.5, 3.1, 3.3, 5]);
  assert.deepEqual(seen.map((fov) => (near(fov, first) ? "beide" : near(fov, second) ? "nah" : fov)), ["beide", "beide", "beide", "nah", "nah"]);
  // Wer schnell klickt, ist schon bei der nächsten Einstellung: Sie wartet nicht.
  const { fov } = (loadGame(GAMES.hauptspiel!).worlds.get("vorplatz")!.scenes["cura-box"]!.shots[2]!.path as { fov: number }[]).at(-1)!;
  assert.ok(near(handover(true, [2.1], { frage: 2 })[0]!, fov));
});

test("FA-E-41: ohne „Bewegung verringern“ gleitet die Kamera schon mit „Eins noch.“ los", () => {
  const [a, b, c] = handover(false, [0.1, 3, 6.5]) as [number, number, number];
  assert.ok(a > 22 && b < 20 && b > 13 && Math.abs(c - 12) < 0.15, `${a}, ${b}, ${c}`);
});
