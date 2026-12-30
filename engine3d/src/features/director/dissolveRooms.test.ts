// Auflösen (FA-E-91) mit echter Bühne: Dasselbe Flag schaltet das Modell über `show` ab, wie im Spiel. Laden, Überspringen, Pause, Wiederholung.
import assert from "node:assert/strict";
import test from "node:test";
import { go, play, scene } from "./scenes/testCatchUp.ts";
import { HOF, STUBE, wait } from "./scenes/testScenes.ts";

const KISTE = "probe-kiste", SEC = 4;
const drives = (...list: object[]) => ({ drives: list }), dissolve = (share?: number) => ({ do: "dissolve", dissolve: "kiste", ...(share && { share }) });
/** Eine Kiste, die ab `riss` halb und ab `weg` ganz geht */
const effects = { dissolves: { kiste: { asset: KISTE, to: "staub", from: "oben", sec: SEC } }, signals: {
  riss: { when: { flag: "riss" }, ...drives(dissolve(0.5)) }, weg: { when: { flag: "weg" }, ...drives(dissolve()) },
} };
const flag = (name: string) => ({ type: "setFlag", flag: name }), clear = (name: string) => ({ type: "clearFlag", flag: name });

/** `show`: Solange das gilt, ist sie im Raum. */
function start(t: Parameters<typeof play>[0], { show = { not: { flag: "weg" } } }: { show?: object } = {}) {
  const steps = [wait(1), flag("weg"), wait(9)];
  const game = play(t, {
    hof: { mit: scene("schnitt", 1) }, cutscenes: { mit: steps, ohne: steps },
    edit(...rooms) { for (const room of rooms) { room.assets.push({ id: KISTE, at: [600, 400] }); room.signals = { da: { when: show, ...drives({ do: "show", node: `part:${KISTE}` }) } }; } }, effects: { [HOF]: effects, [STUBE]: effects },
  });
  const of = (room = HOF) => { const r = game.stage.room(room); return [+r.dissolves.levelOf("kiste").toFixed(2), r.asset(KISTE)!.root.visible]; };
  return { ...game, of, set: (...list: object[]) => game.runtime.runEffects(list as never) };
}

test("FA-E-91: Dasselbe Flag schaltet das Modell ab: Es bleibt in jedem Bild zu sehen, bis die Front durch ist, und ist dann weg", (t) => {
  const game = start(t);
  game.wait(0.5);
  assert.deepEqual(game.of(), [0, true]);
  game.set(flag("weg"));
  let frames = 0;
  game.wait(SEC - 0.2, () => { frames++; assert.equal(game.of()[1], true, `Bild ${frames}`); });
  assert.ok(frames > 60 && Math.abs(Number(game.of()[0]) - 0.95) < 0.02, `${game.of()}`);
  game.wait(0.4);
  assert.deepEqual(game.of(), [1, false]);
});

test("FA-E-91: Wer vorher nicht zu sehen war, taucht zum Auflösen nicht auf", (t) => {
  const game = start(t, { show: { flag: "nie" } });
  game.wait(0.2); game.set(flag("weg"));
  game.wait(SEC + 0.5, () => assert.equal(game.of()[1], false));
});

test("FA-E-91: Nach dem Laden steht alles am Ziel, ganz weg oder halb, und läuft nicht noch einmal", (t) => {
  for (const [name, end] of [["weg", [1, false]], ["riss", [0.5, true]]] as const) {
    const game = start(t);
    game.runtime.state.flags.add(name);
    game.stage.sync(game.runtime.state, { snap: true });
    game.step();
    assert.deepEqual(game.of(), end, name);
    game.wait(1);
    assert.deepEqual(game.of(), end, name);
  }
});

test("FA-E-91: Überspringen mit eigenem Bild: im selben Bild am Ziel", (t) => {
  const game = start(t);
  game.start("mit", 2);
  assert.ok(Number(game.of()[0]) > 0.1 && Number(game.of()[0]) < 0.4, `${game.of()}`);
  game.skip(); game.step();
  assert.deepEqual([game.of(), game.caught()], [[1, false], 1]);
});

test("FA-E-91: Überspringen ohne eigenes Bild: läuft zu Ende", (t) => {
  const game = start(t);
  game.start("ohne", 2);
  game.skip(); game.step();
  assert.ok(Number(game.of()[0]) < 0.5 && game.of()[1] === true, `${game.of()}`);
  game.wait(SEC);
  assert.deepEqual([game.of(), game.caught()], [[1, false], 0]);
});

test("FA-E-91: Übersprungen, während der Raum nicht zu sehen ist: Beim Zeigen steht er am Ziel, auch wenn danach noch ein Flag kam", (t) => {
  const game = start(t), { state } = game.runtime;
  game.wait(0.2);
  game.stage.pose(STUBE);
  state.flags.add("weg");
  game.stage.catchUp(state);
  game.stage.sync(state); // ein späteres Flag gleicht ohne Sprung ab
  assert.deepEqual(game.stage.room(STUBE).group.visible, false);
  game.stage.show([STUBE]);
  game.stage.update(1 / 60, 0);
  assert.deepEqual(game.of(STUBE), [1, false]);
});

test("FA-E-91: Flag gelöscht: sofort heil. Danach läuft es noch einmal von vorn", (t) => {
  const game = start(t);
  game.wait(0.2);
  for (const sec of [2, SEC + 0.5]) {
    game.set(flag("weg")); game.wait(sec);
    assert.ok(Number(game.of()[0]) > 0.4, "läuft");
    game.set(clear("weg")); game.step();
    assert.deepEqual(game.of(), [0, true]);
  }
});

test("FA-E-91: In der Pause steht es still und läuft danach weiter", (t) => {
  const game = start(t);
  game.wait(0.2); game.set(flag("weg")); game.wait(1);
  const before = game.of();
  for (let i = 0; i < 60; i++) game.stage.update(0, 0); // so ruft startGame.ts die Bühne in der Pause
  assert.deepEqual(game.of(), before);
  game.wait(SEC);
  assert.deepEqual(game.of(), [1, false]);
});

test("FA-E-91: Kommt man in den Raum, ist das Modell vom ersten Bild an weg", (t) => {
  const game = start(t);
  game.wait(0.2);
  game.stage.pose(STUBE); // war schon einmal da, sonst gälte noch der Sprung vom Laden
  game.set(flag("weg"), go(STUBE, "angekommen"));
  let seen = 0;
  game.wait(3, () => { if (!game.stage.room(STUBE).group.visible) return; seen++; assert.deepEqual(game.of(STUBE), [1, false]); });
  assert.ok(seen > 30 && game.stage.active.id === STUBE, `${seen} Bilder`);
});
