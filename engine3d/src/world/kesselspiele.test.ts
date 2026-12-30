// Die beiden Zeitspiele am Kessel von Kapitel 1 (K1-R03): Regeln und Bild haben dieselben Schläge, kein Satz verrät einen Fehler, und jeder
// Weg durch das Spiel endet gleich. Geklungen wird nach dem, was man gerade sieht.
import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";
import type { StateSnapshot } from "@engine/core/runtime/state.ts";
import type { BeatTiming, CallTiming, Effect } from "@engine/core/schema/index.ts";
import { ROOT } from "../../tools/lib/alias.mjs";
import { GAMES } from "../../tools/lib/games.mjs";
import { playWay, readWays } from "../../tools/lib/ways.mjs";
import { planRoom } from "../features/sound/cues.ts";
import { createRoomDrives } from "./drives.ts";
import { loadGame } from "./loadGame.ts";

const { worlds, content } = loadGame(GAMES.kapitel1!), room = worlds.get("lehrsaal")!, def = content.rooms.get("lehrsaal")!.def;
const beat = content.timings.get("r03-ruehren")!.def as BeatTiming, call = content.timings.get("r03-rufen")!.def as CallTiming;
const said = (list: readonly Effect[] = []) => list.flatMap((e) => (e.type === "say" ? [e.text] : []));

test("FA-E-63: Am Kessel zählt genau der Schlag, den man hört und als Blase sieht, in jeder Runde", () => {
  for (const [i, { slots, slotMs }] of beat.rounds.entries()) {
    const { phase, bubbles } = room.timings["r03-ruehren"]!.rounds![i]!, { at } = room.sounds[`kessel-takt-${i + 1}`]!, beats = [...slots].flatMap((s, n) => (s === "x" ? [n / slots.length] : []));
    assert.deepEqual([at, room.sounds[`kessel-takt-${i + 1}`]!.phase, bubbles.length], [beats, phase, beats.length], `Runde ${i + 1}`);
    assert.equal(60_000 / room.phases[phase]!.rpm, slots.length * slotMs, `Runde ${i + 1}: ein Durchgang dauert anders als eine Umdrehung`);
  }
});

test("FA-E-63: Jede Blase platzt genau auf ihrem Schlag: Dort steht sie am höchsten, und sofort danach ist sie weg", () => {
  const view = room.timings["r03-ruehren"]!, seen: string[] = [];
  for (const [i, { slots, slotMs }] of beat.rounds.entries()) {
    const { phase, bubbles } = view.rounds![i]!, beats = [...slots].flatMap((s, n) => (s === "x" ? [n / slots.length] : []));
    for (const [n, bubble] of bubbles.entries()) {
      const [name] = Object.entries(room.motions).find(([, m]) => m.type === "cycle" && m.phase === phase && m.node === bubble) ?? assert.fail(`${bubble}: keine Bewegung in „${phase}“`);
      const keys = view.keys![name] ?? assert.fail(`${name}: keine Kurve`), top = Math.max(...keys.map((k) => k[1])), at = keys.findLastIndex((k) => k[1] === top), gone = keys[at + 1]!;
      assert.equal(keys[at]![0], beats[n], `${name}, Runde ${i + 1}`);
      assert.ok(gone[1] === keys[0]![1] && (gone[0] - beats[n]!) * slots.length * slotMs <= 50, `${name} bleibt nach dem Schlag stehen`);
      seen.push(name);
    }
  }
  assert.deepEqual(seen.sort(), Object.keys(view.keys!).sort(), "jede Kurve gehört zu einer Blase");
});

test("FA-E-64: Kein Satz nennt einen Fehler, bevor man ihn sieht. Dominaes Spruch dazu kommt erst nach dem richtigen Ruf", () => {
  const nodes = content.dialogs.get(call.calm)!.nodes;
  for (const [i, { calm, before, solved }] of call.rounds.entries()) {
    const told = nodes[calm]!.lines!.map((l) => l.text), heard = [...call.rounds.slice(0, i).flatMap((r) => [...said(r.before), ...said(r.solved)]), ...said(before)];
    assert.deepEqual(heard.filter((t) => told.includes(t)), i ? [] : [told[0]], `vor Runde ${i + 1}`);
    assert.equal(said(solved)[0], i ? told[0] : undefined, `nach Runde ${i + 1}`);
  }
});

test("FA-E-63, FA-E-64, FA-E-85: Fehlerfrei, zweimal übergekocht oder ab Runde 2 ohne Zeitdruck: Am Kessel endet es gleich", () => {
  const ways = readWays(path.join(ROOT, "kapitel1/wege"));
  for (const [kind, calm] of [["takt", "dominae-haelt"], ["rufen", "vita-haelt"]] as const) {
    const ends = [`r03-${calm}`, ...["fehlerfrei", "zweimal-uebergekocht", "ohne-zeitdruck-ab-runde-2"].map((n) => `r03-${kind}-${n}`)].map((name) => {
      let last: string[] = [];
      const { failure } = playWay({ content }, ways.find((w) => w.name === name)!.way, (s: StateSnapshot) => { last = s.flags.filter((f) => !/^timing\..*\.boiled\./.test(f)).sort(); });
      assert.equal(failure ?? null, null, name);
      assert.ok(last.includes("k1.r03.vorbei"), name);
      return last;
    });
    for (const end of ends.slice(1)) assert.deepEqual(end, ends[0], kind);
  }
});

test("FA-E-64: Man hört, wie Dominae rührt: ruhig, zu schnell, mit Zinn", () => {
  const { loops, timed } = planRoom(room), drives = createRoomDrives(room, def);
  const spoon = (...marks: string[]) => {
    drives.sync({ flags: new Set(marks.map((m) => `szene.r03-rufen.${m}`)), inventory: new Map() }, { snap: true });
    return [...loops, ...timed].filter(({ key }) => /^(holz|zinn)-/.test(key) && drives.isOn("sounds", key)).map(({ key }) => key);
  };
  assert.deepEqual([spoon(), spoon("before"), spoon("boiled")], [[], [], []]);
  assert.deepEqual([spoon("play"), spoon("solved"), spoon("play", "verkehrt")], [["holz-ruehrt"], ["holz-ruehrt"], ["holz-ruehrt"]]);
  assert.deepEqual([spoon("play", "zu-schnell"), spoon("play", "falscher-loeffel")], [["holz-schnell"], ["holz-ruehrt", "zinn-im-kessel"]]);
});

test("FA-E-63, FA-E-64: Die Schlusssätze fallen noch am Kessel und in derselben Folge wie ohne Zeitdruck, danach redet niemand mehr", () => {
  for (const [spiel, first] of [[beat, "Digga! Er schnurrt!"], [call, "Voll das Team, wir zwei."]] as const) {
    const end = [first, "Kohle hinein. Deckel drauf."], { nodes } = content.dialogs.get(spiel.calm)!;
    assert.deepEqual([said(spiel.rounds.at(-1)!.solved).slice(-2), said(spiel.solved)], [end, []], spiel.id);
    assert.deepEqual(nodes["fertig"]!.lines.map((l) => l.text), end, spiel.id);
    assert.ok(Object.values(nodes).every((n) => (n.options ?? []).every((o) => !("end" in o) || o.end !== true)), `${spiel.id}: Ein Knoten endet ohne Schlusssätze`);
  }
});
