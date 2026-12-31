// Zeitspiele in einem erfundenen Raum (FA-E-63, FA-E-64): Alles kommt aus Daten, kein Code kennt Raum oder Rätsel.
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import test from "node:test";
import { drawnIn, lagOf } from "../../world/timingStamp.ts";
import { callName, createTimingCalls, timingCalls } from "./calls.ts";
import { timingSource } from "./source.ts";
import { kitchen, ROUND, TIMINGS } from "./testKitchen.ts";
import { fakeSource, openBeat, openCall } from "./testTiming.ts";

test("FA-E-63: Kennt der Kern keine Zeitspiele, entsteht nichts, und der Raum bleibt, wie er ist", () => {
  const { made, pot } = kitchen({});
  assert.equal(made, undefined);
  assert.equal(pot.children.length, 5);
  const today = timingSource({ state: {}, content: {}, events: { on: () => () => undefined } });
  assert.deepEqual([today.open, today.spec("takt")], [undefined, undefined]);
});

test("FA-E-63: Ein Raum mit anderen Knoten zeigt sein Zeitspiel allein aus Daten und sieht danach aus wie vorher", () => {
  const k = kitchen(), look = () => [k.paddle.visible, k.nodes.get("pivot:suppe")!.children[0]!.visible, k.drives.thin.size, k.steered.size, k.desk.owner, k.nodes.get("part:haube")!.visible];
  const before = look();
  k.step();
  assert.deepEqual(look(), before, "ohne offenes Spiel ist nichts zu sehen");
  k.src.open = openBeat(ROUND, { phase: "before" });
  assert.equal(k.step().position.z, 5, "Ansicht für die Sätze davor");
  assert.equal(k.drives.thin.size, 0);
  k.src.open = openBeat(ROUND, { run: 2 });
  k.step(); assert.equal(k.step().exposure, 0.5);
  assert.deepEqual(look(), [false, false, 1, 1, "zeitspiel", false]);
  assert.deepEqual([k.drives.thin.get("qualm"), k.marks()], [0.2, ["szene.takt.play"]]);
  k.src.open = openBeat(ROUND, { run: 2, phase: "solved" });
  assert.ok(k.step().position.z < 5, "zwischen den Runden bleibt die Kamera am Topf");
  k.src.open = undefined; k.step();
  assert.deepEqual(look(), before);
  assert.deepEqual(k.marks(), []);
  k.made!.dispose();
  assert.equal(k.pot.children.length, 5, "räumt alles ab");
});

test("FA-E-63, FA-E-64: Geht der Raum bei offenem Spiel, bleibt nichts davon zurück", () => {
  for (const open of [openBeat(ROUND, { faults: 2 }), openCall()]) for (const end of ["reset", "dispose"] as const) {
    const k = kitchen(), look = () => [k.paddle.visible, k.nodes.get("pivot:suppe")!.children[0]!.visible, k.nodes.get("part:haube")!.visible, k.drives.thin.size, k.steered.size, k.marks(), [...k.people.values()].map((p) => p.root.visible)], before = look();
    k.src.open = open; k.wait(1);
    assert.notDeepEqual(look(), before);
    // Eine Türfahrt räumt zuerst das Pult, und die Spieluhr steht.
    if (end === "reset") { k.desk.reset(); k.src.open = undefined; k.made!.reset(); k.made!.update(); } else k.made!.dispose();
    assert.deepEqual(look(), before, `${open.timing} ${end}`);
    assert.equal(k.desk.owner, undefined);
    if (end === "dispose") assert.equal(k.pot.children.length, 5);
  }
});

test("FA-E-64: Ausgeblendete Figuren blitzen bei keinem Wechsel auf, und wer inzwischen gegangen ist, bleibt weg", () => {
  const k = kitchen(), seen = () => [...k.people.values()].map((p) => p.root.visible), wrong = { act: "schief", wrong: true, shownAt: 0 };
  k.src.open = openCall({ phase: "before" }); k.step();
  for (const now of [{}, { call: wrong }, { phase: "boiled" }, {}, { phase: "solved" }] as const) for (let i = 0; i < 2; i++) {
    k.src.open = openCall(now); k.step();
    assert.deepEqual(seen(), [false, false], `${JSON.stringify(now)}, Bild ${i + 1}`);
  }
  k.gone.add("figur-koch"); k.refresh(); k.step();
  k.src.open = undefined; k.step();
  assert.deepEqual(seen(), [true, false]);
});

test("FA-E-64: Beim Zuschauen sind Figuren am Topf nur in der nahen Ansicht weg, der andere Löffel kommt erst mit dem Fehler", () => {
  const k = kitchen(), tin = () => k.pot.getObjectByName("zeitspiel-zinn")!.visible, seen = () => [...k.people.values()].map((p) => p.root.visible);
  k.src.open = openCall({ phase: "before" }); k.step();
  assert.deepEqual(seen(), [true, true]);
  k.src.open = openCall(); for (let i = 0; i < 60; i++) k.step();
  assert.deepEqual([seen(), tin()], [[false, false], false]);
  assert.equal(k.steered.get("blubbern")!().turns, 1, "die Blasen schweigen nach ihrem Durchgang");
  k.src.open = openCall({ call: { act: "schief", wrong: true, shownAt: 3150 } }); for (let i = 0; i < 40; i++) k.step();
  assert.deepEqual([tin(), k.marks()], [true, ["szene.ruf.play", "szene.ruf.schief"]]);
  k.src.open = undefined; k.step();
  assert.deepEqual([seen(), tin(), k.steered.size], [[true, true], false, 0]);
});

test("FA-E-63: Ein Treffer lässt am Ort der Blase Ringe laufen, ein Fehler nicht", () => {
  const k = kitchen(), rings = () => k.pot.getObjectByName("zeitspiel-kessel")!.children.filter((c) => c.visible && c.scale.x < 0.2 && c.position.x === 0.3);
  k.nodes.get("pivot:blase")!.position.x = 0.3;
  k.src.open = openBeat(ROUND, { at: 2000 }); k.step();
  k.src.judge({ timing: "takt", round: 0, verdict: "miss", beat: 1 }); k.step();
  assert.equal(rings().length, 0);
  k.src.judge({ timing: "takt", round: 0, verdict: "hit", beat: 1 }); k.step();
  assert.ok(rings().length > 0);
});

test("FA-E-63, FA-E-64: Je Wertung und je sichtbarem Fehler genau ein Zuruf, und nur diese kennt die Prüfung", () => {
  const src = fakeSource(), said: string[] = [], calls = createTimingCalls(src, (name) => said.push(name));
  src.judge({ timing: "takt", round: 0, verdict: "hit", beat: 1 });
  for (let i = 0; i < 5; i++) calls.update();
  src.open = openCall({ at: 3000, call: { act: "schief", wrong: true, shownAt: 3150 } }); calls.update();
  assert.deepEqual(said, ["takt-hit"], "der Übergang ist noch nicht zu sehen");
  src.open = openCall({ at: 3200, call: { act: "schief", wrong: true, shownAt: 3150 } }); for (let i = 0; i < 5; i++) calls.update();
  src.open = openCall({ at: 9000 }); calls.update();
  src.open = openCall({ at: 9500, call: { act: "schief", wrong: true, shownAt: 9400 } }); calls.update();
  assert.deepEqual(said, ["takt-hit", "ruf-schief", "ruf-schief"]);
  const known = timingCalls({ timings: TIMINGS });
  for (const name of [...said, callName("ruf", "boiled")]) assert.ok(known.includes(name), name);
  calls.dispose(); src.judge({ timing: "takt", round: 0, verdict: "hit" });
  assert.equal(said.length, 3);
});

test("FA-E-63: Fehlt das Rührholz, meldet die Konsole es einmal mit Code, und der Raum bleibt spielbar", (t) => {
  const log = t.mock.method(console, "error", () => undefined), k = kitchen(undefined, "stein");
  assert.equal(log.mock.callCount(), 1);
  assert.match(String(log.mock.calls[0]!.arguments[0]), /^room3d\.timing-node: /);
  k.src.open = openBeat(ROUND); k.step();
  assert.deepEqual([k.desk.owner, k.steered.size, k.paddle.visible], [undefined, 0, true]);
});

test("FA-E-63, FA-E-64: Steht das Aussehen nicht, bleibt die schlichte Ansicht, und der Klick zählt ohne Verschiebung", (t) => {
  t.mock.method(console, "error", () => undefined);
  const shown = ({ room }: ReturnType<typeof kitchen>) => ["takt", "ruf", "gibt-es-nicht"].map((id) => [drawnIn(room, id), lagOf(room, id)]);
  const none = [[false, 0], [false, 0], [false, 0]], k = kitchen();
  assert.deepEqual(shown(k), [[true, 20], [true, 20], [false, 0]]);
  k.made!.dispose();
  assert.deepEqual(shown(k), none, "nach dem Abbau");
  assert.deepEqual(shown(kitchen(undefined, "stein")), none, "ohne Rührholz im Modell");
  assert.deepEqual(shown(kitchen({ ruf: { foam: 3 } })), [[false, 0], [true, 20], [false, 0]], "nur was der Kern kennt");
  assert.match(readFileSync(new URL("../../App3D.tsx", import.meta.url), "utf8"), /=> drawnIn\(ctx\.stage\.active, timing\)/, "die Oberfläche fragt danach");
});

test("FA-E-63: Zeitspiele sind eine Szene der Regie und kein eigenes Paket, sonst startet das Spiel im Browser nicht", () => {
  const root = new URL("../", import.meta.url), packs = readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory() && existsSync(new URL(`${d.name}/index.ts`, root))).map((d) => d.name);
  assert.ok(packs.length > 5);
  for (const name of packs) assert.match(readFileSync(new URL(`${name}/index.ts`, root), "utf8"), /export default|default as|as default/, name);
});

test("FA-E-31: Der Kessel entsteht in Schritten. Bricht jemand ab, hängt nichts Neues daran, und der Raum zeigt keine eigene Ansicht", () => {
  const k = kitchen(), parts = () => { let n = 0; k.pot.traverse(() => { n++; }); return n; };
  k.made!.dispose();
  const before = parts(), names = [...k.again()];
  assert.deepEqual(names, ["Schaum: Kugeln", "Schaum: Netz", "Schaum"]);
  assert.ok(parts() > before);
  for (const at of [1, 2, 3]) {
    const other = kitchen();
    other.made!.dispose();
    const work = other.again();
    for (let i = 0; i < at; i++) work.next();
    work.return(undefined as never);
    assert.equal(other.pot.getObjectByName("zeitspiel-kessel"), undefined);
    assert.equal(other.room.ownTimings.size, 0);
  }
});
