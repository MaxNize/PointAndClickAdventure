// Übergaben im echten Ablauf mit Spielkern, Raumwechsel und Regie, ohne Browser (FA-E-41).
import assert from "node:assert/strict";
import test from "node:test";
import type { Vector3 } from "three/webgpu";
import type { Give, Scene } from "../../../../world/sceneSchema.ts";
import { HOF, PARTNER, playScenes, point, run, STUBE, wait, withDoor } from "../testScenes.ts";

const VIEWS = { "gespraech-x-vita": { position: [3, 1.6, 8], target: [6, 1.2, 3], fov: 30 } }, flag = (name: string) => ({ type: "setFlag", flag: name });
const BOX: Give = { asset: "kiste", from: PARTNER, to: "player", hands: "beide", held: { flag: "da" }, given: { flag: "gegeben" }, stowed: { flag: "weg" } };
const scene: Scene = { on: "cutscene", shots: [{ path: [point(0, [3.4, 1.7, 8])] }], marks: { spaet: 1 } };
function play(t: Parameters<typeof playScenes>[0], give: Partial<Give> = {}, scenes: Record<string, Scene> = {}, cutscenes: Record<string, object[]> = {}) {
  const game = playScenes(t, { gives: { box: { ...BOX, ...give } }, views: VIEWS, hof: { s: scene, ...scenes }, cutscenes: { s: [wait(1), flag("gegeben"), wait(1), flag("weg"), wait(4)], ...cutscenes } }), item = game.stage.room(HOF).given.get("box")!;
  const off = (key: string) => { const { x, z } = game.actors.view(key, HOF)!.root.position, at = item.getWorldPosition(item.position.clone()) as Vector3; return Math.hypot(at.x - x, at.z - z); };
  /** Wer ihn vor sich hält */
  return { game, item, holder: () => (!item.visible ? "niemand" : off(`figur-${PARTNER}`) < 0.3 ? "geber" : off("player") < 0.3 ? "nehmer" : "unterwegs") };
}

test("FA-E-41: Eine Übergabe hängt am Spielstand: gehalten auch ohne Szene, nach dem Flag beim Nehmer, dann eingesteckt", (t) => {
  const { game, holder } = play(t);
  game.step();
  assert.equal(holder(), "niemand");
  game.begin(flag("da"));
  game.wait(2);
  assert.equal(holder(), "geber");
  game.begin(flag("gegeben"));
  game.wait(1.5);
  assert.notEqual(holder(), "nehmer", "erst halten ihn beide");
  game.wait(2);
  assert.equal(holder(), "nehmer");
  game.begin(flag("weg"));
  game.wait(1.6);
  assert.notEqual(holder(), "niemand");
  game.wait(0.2);
  assert.equal(holder(), "niemand");
});
test("FA-E-41: Im Menü ruht die Übergabe, nach dem Überspringen gilt sofort der Endstand", (t) => {
  const { game, item, holder } = play(t);
  game.begin(flag("da"));
  game.wait(2);
  game.begin(run("s"));
  game.wait(2);
  const release = game.host.hold("test");
  game.step();
  const { x } = item.position;
  game.wait(1);
  assert.equal(item.position.x, x);
  release();
  game.skip();
  game.step();
  assert.equal(holder(), "niemand");
});
test("FA-E-41: Überspringt jemand die Übergabe und die nächste Szene schließt ohne Schnitt an, läuft sie weiter, mit Schnitt gilt sofort der Endstand", (t) => {
  for (const how of ["gleiten", "schnitt"] as const) {
    const next: Scene = { on: "cutscene", shots: [{ how, path: [point(0, [3, 1.7, 7])] }] };
    const { game, item, holder } = play(t, { stowed: undefined }, { t: next }, { s: [wait(1), flag("gegeben"), wait(2)], t: [wait(9)] });
    game.begin(flag("da"));
    game.wait(2);
    game.begin(run("s"), run("t"));
    game.wait(1.5);
    game.skip();
    let at = item.position.clone(), most = 0;
    game.wait(0.5, () => { most = Math.max(most, item.position.distanceTo(at)); at = item.position.clone(); });
    if (how === "schnitt") assert.equal(holder(), "nehmer");
    else assert.ok(most < 0.05 && holder() !== "nehmer", `${most.toFixed(3)} m in einem Bild, ${holder()}`);
    game.wait(3);
    assert.equal(holder(), "nehmer");
  }
});
test("FA-E-41: Beim Betreten des Raums hat ihn sofort der Richtige, auch wenn er inzwischen gewechselt hat", (t) => {
  const { game, holder } = play(t);
  game.begin(flag("da"));
  game.wait(2);
  game.go(STUBE, Object.keys(game.runtime.content.rooms.get(STUBE)!.def.spawns)[0]!);
  game.wait(3);
  assert.equal(game.stage.active.id, STUBE);
  game.begin(flag("gegeben"));
  game.go(HOF, "zurueck");
  let first: string | undefined;
  game.wait(3, () => { if (game.visible().includes(HOF)) first ??= holder(); });
  assert.deepEqual([first, holder()], ["nehmer", "nehmer"]);
});
test("FA-E-41: „stowed“ in Sekunden zählt ab der Übergabe, ohne „held“ holt der Geber ihn erst dann hervor", (t) => {
  const { game, holder } = play(t, { held: undefined, stowed: 8, hands: ["rechts", "links"] });
  game.begin(flag("da"));
  game.wait(1);
  assert.equal(holder(), "niemand");
  game.begin(flag("gegeben"));
  game.wait(0.7);
  assert.equal(holder(), "geber");
  game.wait(3);
  assert.equal(holder(), "nehmer");
  game.wait(4);
  assert.equal(holder(), "nehmer");
  game.wait(1.5);
  assert.equal(holder(), "niemand");
});
test("FA-E-41: Ohne „to“ trägt ihn jemand, solange „held“ gilt, dann steckt er ihn weg", (t) => {
  const { game, holder } = play(t, { from: "player", to: undefined, given: undefined, stowed: undefined, hands: "links" });
  game.begin(flag("da"));
  game.wait(3);
  assert.equal(holder(), "nehmer");
  game.begin({ type: "clearFlag", flag: "da" });
  game.wait(0.4);
  assert.notEqual(holder(), "niemand");
  game.wait(0.5);
  assert.equal(holder(), "niemand");
});
test("FA-E-41: Eine Marke übergibt nur, solange ihre Szene läuft, danach gilt wieder der Spielstand", (t) => {
  const { game, holder } = play(t, { given: { flag: "szene.s.spaet" }, stowed: undefined });
  game.begin(flag("da"));
  game.wait(2);
  game.begin(run("s"));
  game.wait(5.5);
  assert.equal(holder(), "nehmer");
  game.wait(5);
  assert.equal(holder(), "geber");
});
test("FA-E-41: Geht der Raum, geht sein Gegenstand mit, und niemand fragt mehr nach ihm", (t) => {
  const { game, item } = play(t);
  game.begin(flag("da"));
  game.wait(1);
  game.dispose();
  const { x } = item.position;
  game.begin(flag("gegeben"));
  game.wait(1);
  assert.equal(item.position.x, x);
});
test("FA-E-31: Kommt ein freigegebener Raum wieder, hat der Richtige den neuen Gegenstand sofort in der Hand, der alte ist weg", (t) => {
  const { game, item } = play(t), { stage, actors } = game, see = (id: string) => { stage.setActive(id); stage.show([id]); actors.refresh(); game.step(); };
  game.begin(flag("da"));
  game.wait(1);
  see(STUBE);
  game.leave(HOF); actors.leave(HOF); stage.remove(HOF);
  game.begin(flag("gegeben"));
  game.wait(1);
  stage.add(HOF, new Map()); actors.enter(HOF, new Map()); game.enter(HOF); game.warmed(HOF);
  see(HOF);
  const next = stage.room(HOF).given.get("box")!, at = next.getWorldPosition(item.position.clone()) as Vector3, { x, z } = actors.view("player", HOF)!.root.position;
  let old = 0;
  stage.scene.traverse((o) => { if (o === item) old++; });
  assert.deepEqual([next === item, old, next.visible, Math.hypot(at.x - x, at.z - z) < 0.3], [false, 0, true, true]);
});

test("FA-E-41: Der Geber streckt ihn mit „offers“ schon hin und zieht ihn zurück, wenn es nicht mehr gilt", (t) => {
  const { game, item, holder } = play(t, { offers: { flag: "reicht" } });
  game.begin(flag("da"));
  game.wait(2);
  const { x } = item.position;
  game.begin(flag("reicht"));
  game.wait(1.3);
  assert.equal(holder(), "unterwegs");
  game.begin({ type: "clearFlag", flag: "reicht" });
  game.wait(1.3);
  assert.deepEqual([holder(), Math.abs(item.position.x - x) < 0.005], ["geber", true]);
});
test("FA-E-41: Trägt jemand etwas durch eine Tür, sieht man es in jedem Bild der Fahrt genau einmal", (t) => {
  const carried: Give = { asset: "kiste", from: "player", hands: "links", held: { flag: "da" } }, game = playScenes(t, { gives: { box: carried }, stubeGives: { kiste: carried }, edit: withDoor }), rooms = [HOF, STUBE];
  game.begin(flag("da"));
  game.wait(2);
  let both = 0;
  const count = () => { const seen = game.visible(); if (seen.length === 2) both++; assert.equal(rooms.filter((r) => seen.includes(r) && [...game.stage.room(r).given.values()].some((o) => o.visible)).length, 1); };
  game.go(STUBE, "angekommen");
  game.wait(6, count);
  game.go(HOF, "zurueck");
  game.wait(6, count);
  assert.ok(both > 60 && game.log.every((l) => l.endsWith("tuer")), `${both} Bilder mit beiden Räumen`);
});
test("FA-E-41: Laden im selben Raum gilt sofort, vorwärts und zurück, ohne Übergabe", (t) => {
  const { game, item, holder } = play(t, { stowed: undefined }), { x: near } = item.position, store = (type: "save" | "load") => assert.deepEqual(game.runtime.dispatch({ type }), { ok: true });
  game.begin(flag("da"));
  game.wait(2);
  store("save");
  game.begin(flag("gegeben"));
  game.wait(4);
  assert.equal(holder(), "nehmer");
  store("load");
  game.step();
  const { x } = item.position;
  assert.equal(holder(), "geber");
  game.wait(4);
  assert.ok(Math.abs(item.position.x - x) < 1e-6 && x !== near, "er wandert nicht mehr");
  game.begin(flag("gegeben"));
  game.wait(4);
  store("save");
  game.begin({ type: "clearFlag", flag: "gegeben" });
  game.wait(4);
  assert.equal(holder(), "geber");
  store("load");
  game.step();
  assert.equal(holder(), "nehmer");
});
