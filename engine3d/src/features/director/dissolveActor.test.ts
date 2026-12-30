// Figuren lösen sich auf (FA-E-77, FA-E-91), mit echter Bühne und echten Figuren: Wer zerfällt, bleibt zu sehen, obwohl der Kern sie mit
// demselben Flag wegnimmt. Laden, Überspringen und Raumwechsel enden wie der ganze Lauf.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import type { Mesh, Object3D } from "three/webgpu";
import { indexNodes } from "../../world/assets.ts";
import { body, spec } from "../../world/testFigure.ts";
import { standAtHome } from "./catchUp.ts";
import { go, play, scene } from "./scenes/testCatchUp.ts";
import { HOF, STUBE, wait } from "./scenes/testScenes.ts";

const MANN = "mann", KEY = `figur-${MANN}`, HAUFEN = "probe-haufen", SEC = 4, AT = { x: 1200, y: 700 };
const read = (file: string) => readFileSync(new URL(`../../../e2e/fixtures/durchgaenge/content/${file}`, import.meta.url), "utf8");
const flag = (name: string) => ({ type: "setFlag", flag: name }), clear = (name: string) => ({ type: "clearFlag", flag: name });
const person = { id: MANN, name: "Mann", height: 340, speed: 300, textColor: "#ffffff", pivots: { side: {}, front: {}, back: {} } };
const signal = (name: string, dissolve: string, share?: number) => ({ when: { flag: name }, drives: [{ do: "dissolve", dissolve, ...(share && { share }) }] });

type Options = { /** Wann er im Hof steht, ohne das Flag des Zerfalls */ here?: object; rest?: string; /** Haufen so weit neben ihm (m) */ beside?: number };
/** Der Mann zerfällt mit `weg` und lässt einen Haufen zurück, mit `ich` geht die Spielfigur in Stufen. Sein erster Platz im Raum gilt nie. */
function start(t: Parameters<typeof play>[0], { here, rest, beside = 0 }: Options = {}) {
  const model = () => { const { root, clips } = body(); return { asset: { root, node: indexNodes(root), clips }, spec: spec() }; };
  const place = { character: MANN, facing: "left", walkTo: { x: 900, y: 700 }, verbs: { look: [{ type: "say", text: "Er schweigt." }] } }, gone = { not: { flag: "weg" } };
  const steps = [wait(1), flag("weg"), wait(9)];
  const game = play(t, {
    hof: { mit: scene("schnitt", 1) }, cutscenes: { mit: steps, ohne: steps, sonst: [flag("nie"), flag("da")] }, bodies: { [MANN]: model(), lio: model() },
    files: {
      [`rooms/${HOF}/room.json`]: { ...JSON.parse(read(`rooms/${HOF}/room.json`)) as object, characters: [{ ...place, x: 500, y: 500, facing: "front", visibleIf: { flag: "nie" } }, { ...place, ...AT, ...(rest && { rest }), visibleIf: here ? { all: [here, gone] } : gone }] },
      [`characters/${MANN}/character.json`]: person, [`characters/${MANN}/character.svg`]: read("characters/lio/character.svg"),
    },
    edit(hof) { hof.assets.push({ id: HAUFEN, at: [AT.x + beside * 200, AT.y] }); if (rest) Object.assign(hof, { rests: { [rest]: { height: 0.45 } } }); },
    effects: { [HOF]: {
      dissolves: { mann: { actor: MANN, to: "staub", from: "oben", sec: SEC, leaves: HAUFEN }, ich: { actor: "player", to: "staub", from: "oben", sec: SEC } },
      signals: { weg: signal("weg", "mann"), halb: signal("halb", "ich", 0.5), ganz: signal("ganz", "ich") },
    } },
  });
  const view = game.actors.view(KEY, HOF)!, heap = game.stage.room(HOF).asset(HAUFEN)!.root;
  return { ...game, view, heap, level: (name = "mann") => game.stage.room(HOF).dissolves.levelOf(name), set: (...list: object[]) => game.runtime.runEffects(list as never), drawn: (who = view.root) => drawn(who) };
}
/** Netze, die das Bild unter `root` zeichnet: die der Figur oder ihre Zwillinge zum Auflösen */
function drawn(root: Object3D): "heil" | "Zwilling" | "nichts" {
  const names: string[] = [];
  root.traverseVisible((o) => { if ((o as Mesh).isMesh && o.layers.mask & 1 && o.userData.target === undefined) names.push(o.name); });
  if (!names.length || !root.visible) return "nichts";
  assert.equal(new Set(names.map((n) => n.includes("-aufloesen"))).size, 1, `beide zugleich: ${names.join(", ")}`);
  return names[0]!.includes("-aufloesen") ? "Zwilling" : "heil";
}

test("FA-E-77: Vorher ist die Figur zu sehen und der Haufen nicht, nachher umgekehrt an derselben Stelle, auch nach einem Raumwechsel", (t) => {
  const game = start(t), { view, heap } = game;
  game.wait(0.3);
  assert.deepEqual([game.drawn(), heap.visible], ["heil", false]);
  const at = view.root.position.clone();
  game.set(flag("weg"));
  let frames = 0;
  game.wait(SEC - 0.2, () => { frames++; assert.equal(game.drawn(), "Zwilling", `Bild ${frames}`); });
  assert.ok(frames > 60 && heap.visible && heap.scale.y === 1, `Haufen ${heap.scale.y}`);
  game.wait(0.4);
  assert.deepEqual([game.drawn(), view.root.visible, heap.visible], ["nichts", false, true]);
  assert.ok(Math.hypot(heap.getWorldPosition(at.clone()).x - at.x, heap.getWorldPosition(at.clone()).z - at.z) <= 0.02);
  game.set(go(STUBE, "angekommen")); game.wait(3);
  assert.equal(game.stage.active.id, STUBE);
  game.set(go(HOF, "zurueck"));
  game.wait(3, () => assert.deepEqual([game.drawn(), heap.visible], ["nichts", true]));
});

test("FA-E-77: Der Haufen wächst erst, wenn die Figur schon zerfällt, und wird nie kleiner", (t) => {
  const game = start(t), seen: number[] = [];
  game.wait(0.2); game.set(flag("weg"));
  game.wait(1, () => assert.equal(game.heap.visible, false));
  game.wait(SEC, () => { if (game.heap.visible) seen.push(game.heap.scale.y); });
  assert.ok(seen[0]! < 0.1 && seen.at(-1) === 1 && seen.every((s, i) => !i || s >= seen[i - 1]!), `${seen[0]} bis ${seen.at(-1)}`);
});

test("FA-E-77: Beim Zerfallen springt sie nicht zu ihrem anderen Platz, dreht sich nicht um und steht nicht auf", (t) => {
  for (const rest of [undefined, "hocker"]) {
    const game = start(t, rest ? { rest } : {}), { root } = game.view, tall = () => game.actors.headOf(KEY, HOF)!.y;
    game.wait(0.5);
    const at = root.position.clone(), { y: turn } = root.rotation, head = tall();
    game.set(flag("weg"));
    let frames = 0;
    game.wait(SEC - 0.2, () => {
      if (++frames === 60) standAtHome({ ...game, actor: game.actors.view }, false); // so stellt die Regie nach dem Überspringen alle hin
      assert.ok(root.position.distanceTo(at) < 1e-6 && Math.abs(root.rotation.y - turn) < 1e-6, `${rest}: Bild ${frames}`);
      assert.ok(Math.abs(tall() - head) < 1e-6, `${rest}: steht auf`);
    });
    game.wait(0.5); game.set(clear("weg")); game.step();
    assert.equal(game.drawn(), "heil", "Flag gelöscht: wieder da");
    assert.ok(root.position.distanceTo(at) < 1e-6);
  }
});

test("FA-E-77: Wer vorher nicht zu sehen war, taucht zum Zerfallen nicht auf", (t) => {
  const game = start(t, { here: { flag: "da" } });
  game.wait(0.2); game.set(flag("weg"));
  game.wait(SEC + 0.5, () => assert.equal(game.drawn(), "nichts"));
});

test("FA-E-77: Ab dem Flag lässt sie sich nicht mehr anklicken, obwohl sie noch zu sehen ist", (t) => {
  const game = start(t), clicks = () => game.actors.targets().filter((o) => o.userData.target === MANN || o.userData.target === KEY).length;
  game.wait(0.2);
  assert.equal(clicks(), 1);
  game.set(flag("weg"));
  assert.equal(clicks(), 0);
  game.wait(1, () => assert.deepEqual([clicks(), game.drawn()], [0, "Zwilling"]));
});

test("FA-E-77, FA-E-91: Nach dem Laden steht sie kein Bild lang da, auch die Spielfigur nicht", (t) => {
  const game = start(t), { state } = game.runtime, me = game.actors.view("player")!.root;
  for (const name of ["weg", "ganz"]) state.flags.add(name);
  game.stage.sync(state, { snap: true }); game.actors.reset(HOF, { player: true }); game.actors.refresh(); // wie startGame.ts
  assert.equal(game.drawn(), "nichts");
  game.wait(1, () => assert.deepEqual([game.drawn(), game.drawn(me), game.heap.visible, game.heap.scale.y], ["nichts", "nichts", true, 1]));
});

test("FA-E-77: Überspringen mit eigenem Bild: im selben Bild weg. Ohne eigenes Bild zerfällt sie zu Ende", (t) => {
  const game = start(t);
  game.start("mit", 2);
  assert.equal(game.drawn(), "Zwilling");
  game.skip(); game.step();
  assert.deepEqual([game.drawn(), game.heap.visible, game.caught()], ["nichts", true, 1]);
  const other = start(t);
  other.start("ohne", 2); other.skip(); other.step();
  assert.deepEqual([other.drawn(), other.level() < 0.5], ["Zwilling", true]);
  other.wait(SEC);
  assert.deepEqual([other.drawn(), other.heap.visible], ["nichts", true]);
});

test("FA-E-77: Fiel das Flag, während man in einem anderen Raum war, ist sie beim Zurückkommen vom ersten Bild an weg", (t) => {
  const game = start(t);
  game.wait(0.2); game.set(go(STUBE, "angekommen")); game.wait(3);
  assert.equal(game.stage.room(HOF).group.visible, false);
  game.set(flag("weg")); game.wait(0.5); game.set(go(HOF, "zurueck"));
  let seen = 0;
  game.wait(3, () => { if (!game.stage.room(HOF).group.visible) return; seen++; assert.equal(game.drawn(), "nichts", `Bild ${seen}`); });
  assert.ok(seen > 30);
});

test("FA-E-77: Zeichnet das Aufwärmen zwischendurch einen anderen Raum, zerfällt sie danach weiter", (t) => {
  const game = start(t);
  game.wait(0.2); game.set(flag("weg")); game.wait(1);
  game.stage.show([STUBE]); game.actors.refresh(); // wie previews.ts, innerhalb eines Bilds
  assert.equal(game.drawn(), "nichts");
  game.stage.show([HOF]); game.actors.refresh();
  game.wait(1, () => assert.equal(game.drawn(), "Zwilling"));
});

test("FA-E-91: Die Spielfigur geht in Stufen, der Kern kennt sie weiter, und in einem Raum ohne Eintrag ist sie ganz", (t) => {
  const game = start(t), me = game.actors.view("player")!.root, all = () => [game.drawn(me), +game.level("ich").toFixed(2)];
  game.wait(0.2);
  assert.deepEqual(all(), ["heil", 0]);
  game.set(flag("halb")); game.wait(3);
  assert.deepEqual(all(), ["Zwilling", 0.5]);
  game.set(flag("ganz")); game.wait(1);
  assert.deepEqual(all(), ["Zwilling", 0.75]);
  game.wait(1.2);
  assert.deepEqual([...all(), me.visible, game.runtime.state.room], ["nichts", 1, true, HOF]);
  game.set(go(STUBE, "angekommen")); game.wait(3);
  assert.equal(game.drawn(me), "heil");
  game.set(go(HOF, "zurueck")); game.wait(3);
  assert.equal(game.drawn(me), "nichts");
  game.set(clear("ganz"), clear("halb")); game.step();
  assert.deepEqual(all(), ["heil", 0]);
});
