// Neuer Platz im selben Raum (`changeRoom` in den Raum, der zu sehen ist, FA-E-41): Die Kamera steht sofort in der Ansicht, die jetzt gilt,
// statt im hellen Bild hinzufahren. Szenen behalten Vorrang, und unter Schwarz zählt auch ein Flag, das erst danach kommt.
import assert from "node:assert/strict";
import test from "node:test";
import { flag, go, LAMP, play, scene } from "./scenes/testCatchUp.ts";
import { HOF, point, wait } from "./scenes/testScenes.ts";

const off = (name: string) => ({ type: "clearFlag", flag: name }), VIEWS = { eins: [2, 1.6, 7], zwei: [5, 2.2, 6] } as const, BLACK = 0.0001;
type Name = keyof typeof VIEWS;
const near = (name: Name) => ({ position: VIEWS[name], target: [3, 1.2, 1], fov: 34, near: { when: { flag: name } } });
const swap = [off("eins"), flag("zwei"), go(HOF, "zurueck")];

/** Der Hof mit zwei nahen Ansichten, am Anfang gilt `eins` */
function begin(t: Parameters<typeof play>[0], more: Parameters<typeof play>[1] = {}) {
  const game = play(t, { edit(hof) { Object.assign(hof, LAMP); Object.assign(hof.cameras.standard!, { follow: { center: 3, deadZone: 0, factor: 0.5 } }); Object.assign(hof.cameras, { eins: near("eins"), zwei: near("zwei") }); }, ...more });
  game.begin(flag("eins"));
  game.wait(8);
  /** Abstand zur nahen Ansicht, m */
  const from = (name: Name) => Math.hypot(...game.pose().position.map((v, i) => v - VIEWS[name][i]!));
  assert.ok(from("eins") < 1e-3, "Am Anfang steht sie in `eins`");
  game.camera.userData.cut = false;
  return { ...game, from };
}

test("FA-E-41: Wechselt eine Sequenz den Platz im selben Raum, steht die Kamera im nächsten Bild in der neuen Ansicht und bleibt dort", (t) => {
  for (const steps of [swap, [swap[2]!, swap[0]!, swap[1]!]]) {
    const game = begin(t, { cutscenes: { platz: [...steps, wait(5)] } });
    game.start("platz", 0);
    game.step();
    assert.ok(game.from("zwei") < 1e-3, `noch ${game.from("zwei")} m`);
    assert.equal(game.camera.userData.cut, true, "Die Kantenglättung erfährt den Schnitt");
    assert.ok(game.most(4) < 1e-3, "Danach fährt nichts mehr");
    game.dispose();
  }
});

test("FA-E-41: Kommt das Flag erst später, aber noch unter Schwarz, steht sie dort, sobald es hell wird", (t) => {
  const game = begin(t, { cutscenes: { platz: [go(HOF, "zurueck"), wait(0.3), off("eins"), flag("zwei"), wait(5)] } });
  game.look.graded = BLACK;
  game.start("platz", 0.2);
  assert.ok(game.from("eins") < 1e-3);
  game.wait(0.15);
  game.look.graded = 1;
  assert.ok(game.from("zwei") < 1e-3 && game.most(4) < 1e-3, `noch ${game.from("zwei")} m`);
});

test("FA-E-41: Im hellen Bild fährt sie ohne neuen Platz weiterhin ruhig von einer nahen Ansicht zur anderen", (t) => {
  const game = begin(t);
  game.begin(off("eins"), flag("zwei"));
  assert.ok(game.most(8) < 0.1 && game.from("zwei") < 1e-3);
});

test("FA-E-41: Zurück auf die Standardansicht springt sie ebenso, und unter Schwarz auch in derselben Ansicht", (t) => {
  const game = begin(t, { cutscenes: { platz: [off("eins"), go(HOF, "zurueck")] } });
  game.start("platz", 0);
  game.step();
  assert.equal(game.camera.userData.shot, undefined, "Es gilt die Standardansicht");
  assert.ok(game.camera.userData.cut === true && game.most(3) < 1e-3);
  Object.assign(game.runtime.state.player, { x: 1500 });
  game.actors.reset(HOF, { player: true });
  game.wait(2);
  game.look.graded = BLACK;
  game.start("platz", 0);
  game.step();
  assert.equal(game.camera.userData.cut, true, "Gleiche Ansicht, neuer Platz");
  assert.ok(game.most(3) < 1e-3, "Danach gleitet nichts");
});

test("FA-E-41: Eine laufende Einstellung bleibt stehen, danach kommt gleich die neue Ansicht", (t) => {
  const game = begin(t, { hof: { platz: { ...scene("schnitt", 1), back: 0 } }, cutscenes: { platz: [wait(1), ...swap, wait(1)] } });
  game.start("platz", 0.9);
  const at = game.pose().position;
  assert.ok(Math.abs(at[0] - 1) < 1e-3, "Die Szene führt");
  game.wait(1, () => assert.deepEqual(game.pose().position.map((v) => +v.toFixed(3)), at.map((v) => +v.toFixed(3))));
  assert.equal(game.camera.userData.cut, false, "Unter ihrem Bild ist kein Schnitt");
  for (let i = 0; i < 60 && game.camera.userData.shot !== "zwei"; i++) { assert.ok(Math.abs(game.pose().position[0] - 1) < 1e-3, "Bis zum Schnitt führt die Szene"); game.step(); }
  assert.ok(game.from("zwei") < 1e-3 && game.most(4) < 1e-3, `noch ${game.from("zwei")} m`);
});

test("FA-E-41: Fährt sie gerade in eine Einstellung oder aus einer zurück, springt kein halbes Bild", (t) => {
  const glide = { on: "cutscene", shots: [{ path: [point(0, [2, 1.7, 7]), point(3, [4, 1.7, 7])] }], back: 3 } as ReturnType<typeof scene>;
  const back = begin(t, { hof: { fahrt: glide }, cutscenes: { fahrt: [wait(3)], platz: [...swap, wait(9)] } });
  back.start("fahrt", 3.8);
  assert.ok(back.from("eins") > 0.05, "Sie fährt noch zurück");
  back.start("platz", 0);
  back.step();
  assert.ok(back.from("zwei") < 1e-3 && back.most(4) < 1e-3, `noch ${back.from("zwei")} m`);
});

test("FA-E-41: Übersprungen steht sie genauso dort, auch mit eigenem Bild", (t) => {
  for (const hof of [{}, { platz: scene("schnitt", 1) }] as Record<string, ReturnType<typeof scene>>[]) {
    const game = begin(t, { hof, cutscenes: { platz: [wait(2), ...swap, wait(5)] } });
    game.start("platz");
    game.skip(); game.step();
    assert.ok(game.from("zwei") < 1e-3 && game.camera.userData.cut === true, `noch ${game.from("zwei")} m`);
    assert.ok(game.most(4) < 1e-3);
    game.dispose();
  }
});
