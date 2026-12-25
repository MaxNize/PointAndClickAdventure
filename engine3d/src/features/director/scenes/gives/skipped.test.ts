// Übersprungene Sequenzen und die Übergabe darin (FA-E-41): Ohne Schnitt läuft sie weiter, mit Schnitt gilt sofort der Endstand. Dazu „Bewegung verringern“.
import assert from "node:assert/strict";
import test from "node:test";
import type { Give, Scene } from "../../../../world/sceneSchema.ts";
import { HOF, PARTNER, playScenes, point, run, wait } from "../testScenes.ts";

const VIEWS = { "gespraech-x-vita": { position: [3, 1.6, 8], target: [6, 1.2, 3], fov: 30 } }, flag = (name: string) => ({ type: "setFlag", flag: name });
const BOX: Give = { asset: "kiste", from: PARTNER, to: "player", hands: "beide", held: { flag: "da" }, given: { flag: "gegeben" } };
const scene = (how: "gleiten" | "schnitt", x: number): Scene => ({ on: "cutscene", shots: [{ how, path: [point(0, [x, 1.7, 7])] }] });
/** Die Partnerin hält die Kiste. `mit` hat ein Bild, `ohne` nicht. */
function play(t: Parameters<typeof playScenes>[0]) {
  const steps = [wait(1), flag("gegeben"), wait(4)];
  const game = playScenes(t, { gives: { box: BOX }, views: VIEWS, hof: { mit: scene("schnitt", 1), danach: scene("gleiten", 4) }, cutscenes: { mit: steps, ohne: steps, danach: [wait(9)] } }), item = game.stage.room(HOF).given.get("box")!;
  game.begin(flag("da"));
  game.wait(2);
  const off = (key: string) => { const { x, z } = game.actors.view(key, HOF)!.root.position; return Math.hypot(item.position.x - x, item.position.z - z); };
  const holder = () => (off(`figur-${PARTNER}`) < 0.3 ? "geber" : off("player") < 0.3 ? "nehmer" : "unterwegs");
  return {
    game, holder,
    /** Größter Schritt der Kiste in einem Bild, m */
    most(sec: number) { let at = item.position.clone(), most = 0; game.wait(sec, () => { most = Math.max(most, item.position.distanceTo(at)); at = item.position.clone(); }); return most; },
  };
}
const calmly = (t: { after(fn: () => void): void }) => {
  Object.assign(globalThis, { matchMedia: () => ({ matches: true }) });
  t.after(() => { delete (globalThis as { matchMedia?: unknown }).matchMedia; });
};

test("FA-E-41: Überspringt jemand eine Sequenz ohne eigenes Bild, schneidet nichts, und die Übergabe läuft ohne Sprung zu Ende", (t) => {
  const { game, holder, most } = play(t), before = game.shot().at;
  game.begin(run("ohne"));
  game.wait(0.5);
  game.skip();
  const step = most(0.5);
  assert.ok(step < 0.05 && holder() !== "nehmer", `${step.toFixed(3)} m in einem Bild, ${holder()}`);
  assert.deepEqual(game.shot().at, before);
  assert.ok(most(3.5) < 0.05);
  assert.equal(holder(), "nehmer");
});
test("FA-E-41: Überspringt jemand die Szene der Übergabe, schneidet das Bild, und der Nehmer hat den Gegenstand sofort", (t) => {
  const { game, holder } = play(t);
  game.begin(run("mit"));
  game.wait(0.9);
  game.skip();
  game.step();
  assert.equal(holder(), "nehmer");
});
test("FA-E-41: Mit „Bewegung verringern“ läuft die Übergabe wie sonst, nur das Bild schneidet", (t) => {
  calmly(t);
  const { game, holder, most } = play(t);
  game.begin(run("mit"));
  game.step();
  assert.deepEqual(game.shot().at, [1, 1.7, 7], "das Bild steht sofort");
  assert.ok(most(2) < 0.05 && holder() !== "nehmer");
  assert.ok(most(2.5) < 0.05);
  assert.equal(holder(), "nehmer");
});
test("FA-E-41: Mit „Bewegung verringern“ schneidet auch die anschließende Szene, nach dem Überspringen gilt deshalb sofort der Endstand", (t) => {
  calmly(t);
  const { game, holder } = play(t);
  game.begin(run("mit"), run("danach"));
  game.wait(0.9);
  game.skip();
  game.step();
  assert.deepEqual([holder(), game.shot().at], ["nehmer", [4, 1.7, 7]]);
});
