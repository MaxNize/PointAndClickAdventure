// Der Weg durch die Nacht in Kapitel 3, ohne Browser: jede Besetzung der Karte und jede Folge an den drei Entscheidungen führt weiter.
import assert from "node:assert/strict";
import test from "node:test";
import { DEFAULTS, playStep, settle } from "../../../tools/content/demoPlay.mjs";
import { shownBoard } from "@engine/core/board/plan.ts";
import { createRuntime } from "@engine/core/runtime/runtime.ts";
import { applySavedState } from "@engine/core/save/loadState.ts";
import { laidOf } from "@engine/core/state/boards.ts";
import { evalCondition } from "@engine/core/state/conditions.ts";
import { GAMES } from "../../tools/lib/games.mjs";
import { loadGame } from "./loadGame.ts";

const { content } = loadGame(GAMES.kapitel3), MAP = content.boards.get("k3-weg")!.def;
const STATIONS = { flur: ["dominae", "placere", "plus"], keller: ["honor", "semper", "gloria"], ausgang: ["venia", "fortuna", "salus"] } as const;
type Place = keyof typeof STATIONS;
const PLACES = Object.keys(STATIONS) as Place[], ALL = PLACES.flatMap((p) => [...STATIONS[p]]), rescued = (names: readonly string[]) => names.map((n) => `rettung.${n}`);
const NIGHT = ["k3.abschied", "k3.r03.begonnen", "k3.w4.nacht", ...[1, 2, 3].map((n) => `kapitel${n}.begonnen`), "tag.abend", "zeit.s6w4"];
/** Woran man an einer Station hört, wer hilft. `leer`: Niemand hilft, obwohl jemand könnte. */
const FIRST: Record<string, string> = {
  dominae: "Digga, geh.", placere: "Diese Haltung!", plus: "Mein Vater wird sich freuen", honor: "Die Tür klemmt nicht mehr.", semper: "Wir haben die Tür schon offen.", gloria: "Fertig! Vor dir.",
  venia: "Entschuldigung, da lang.", fortuna: "Wetten, du bist draußen", salus: "Hast du schon gegessen?",
  "leer-flur": "Hier hilft mir keiner.", "leer-keller": "Die Tür ist zu, und ich wollte es ja allein können.", "leer-ausgang": "Niemand da. Dann eben mit Worten.",
};
const touch = (target: string) => ({ do: "interact", target, verb: "use" }), exit = (target: string) => ({ do: "exit", target }), choose = (option: string) => ({ do: "choose", option });
const LOAD = { do: "useItem", item: "leuchtstein", target: "hotspot-fackel" }, OPEN = [touch("hotspot-karte"), choose("karte")], place = (piece: string, at: string) => ({ do: "place", piece, place: at });
/** Was an einer Station ohne Hilfe zu tun ist */
const ALONE: Record<Place, readonly object[]> = {
  flur: [touch("hotspot-fenster")], keller: ["rechts", "links", "mitte"].map((side) => exit(`hotspot-muendung-${side}`)),
  ausgang: [{ do: "interact", target: "hotspot-dienstplan", verb: "look" }, exit("hotspot-tor"), choose("ernte")],
};
const walk = (alone: readonly Place[]) => {
  const at = (place: Place) => (alone.includes(place) ? ALONE[place] : []);
  return [LOAD, ...at("flur"), exit("hotspot-treppe"), choose("nische"), exit("hotspot-kellertuer"), ...at("keller"), exit("hotspot-muendung-links"), choose("seite"), touch("hotspot-gang"), choose("licht"), ...at("ausgang")];
};

/** Laufzeit in der Nacht, an dieser Stelle und mit diesen Flags */
function night(room: string, spawn: string, flags: readonly string[]) {
  const said: string[] = [], errors: unknown[] = [], rt = createRuntime(content, { room: content.game!.startRoom, spawn: content.game!.startSpawn });
  rt.events.on("say", ({ text }) => void said.push(text));
  rt.events.on("error", (e) => void errors.push(e));
  rt.start();
  settle(rt, DEFAULTS);
  applySavedState(rt, { schemaVersion: 1, room, player: { ...content.rooms.get(room)!.def.spawns[spawn]! }, flags: [...NIGHT, ...flags], inventory: [{ item: "leuchtstein", count: 1 }] });
  said.length = 0;
  const run = (steps: readonly object[]) => steps.forEach((step) => assert.ok(playStep(rt, step, DEFAULTS).ok && settle(rt, DEFAULTS), JSON.stringify(step)));
  return { rt, said, errors, run, has: (flag: string) => rt.state.flags.has(`k3.r03.${flag}`) };
}

test("FA-E-74: Jede der 64 Besetzungen der Karte führt hinaus, und an jeder Station spricht, wer dort steht", () => {
  const none = undefined, picks = (at: Place) => [none, ...STATIONS[at]];
  let count = 0;
  for (const flur of picks("flur")) for (const keller of picks("keller")) for (const ausgang of picks("ausgang")) {
    const set = { flur, keller, ausgang }, name = JSON.stringify(set), { said, errors, run, has } = night("korridor", "von-zimmer", rescued(ALL));
    run([...OPEN, ...PLACES.flatMap((at) => (set[at] ? [place(set[at]!, at)] : [])), { do: "confirmBoard" }, ...walk(PLACES.filter((at) => !set[at]))]);
    assert.deepEqual([errors, has("geloest")], [[], true], name);
    PLACES.forEach((at, i) => assert.deepEqual([has(`s${i + 1}.hilfe`), has(`s${i + 1}.umweg`)], [!!set[at], !set[at]], name));
    const heard = Object.keys(FIRST).filter((who) => said.some((s) => s.startsWith(FIRST[who]!)));
    assert.deepEqual(heard.sort(), PLACES.map((at) => set[at] ?? `leer-${at}`).sort(), name);
    count++;
  }
  assert.equal(count, 64);
});

test("FA-E-74: Auf der Karte liegt nur, wer gerettet ist, und sagt auf jedem falschen Platz selbst nein", () => {
  for (const name of ALL) {
    const { rt, run, errors } = night("korridor", "von-zimmer", rescued([name])), wrong = PLACES.filter((at) => !(STATIONS[at] as readonly string[]).includes(name));
    run(OPEN);
    assert.deepEqual(Object.keys(shownBoard(MAP, rt.state).pieces), [name]);
    assert.equal(wrong.length, 2);
    for (const at of wrong) {
      run([place(name, at)]);
      assert.equal(rt.state.board!.refused?.text, (MAP.pieces[name] as { refused?: string }).refused, `${name} auf ${at}`);
      assert.equal(laidOf(MAP, rt.state.flags)[name]?.place, undefined, `${name} auf ${at}`);
    }
    run([place(name, PLACES.find((at) => !wrong.includes(at))!)]);
    assert.deepEqual([rt.state.board!.refused, errors], [undefined, []], name);
  }
});

/** Wer ohne Hilfe an einer Station steht, solange er nicht gerettet ist */
const FIXED = [
  { at: "flur", name: "dominae", id: "dominae-feroces-klassenclown", room: "korridor", second: "Er hält Stille so gut aus." },
  { at: "keller", name: "honor", id: "honor-plumbum-mitschueler", room: "halle", second: "Er zählt nicht, wie lange ich brauche." },
  { at: "ausgang", name: "fortuna", id: "fortuna-cuprum-schueler-mit-schulden", room: "rampe", second: "Der echte hätte gewettet, wohin." },
] as const;

test("FA-E-86: Mit leerer Karte steht an jeder Station, wer nicht gerettet ist, sonst niemand", () => {
  for (let mask = 0; mask < 8; mask++) {
    const names = FIXED.filter((_, i) => mask & (1 << i)).map((f) => f.name), { rt, said, errors, run, has } = night("korridor", "von-zimmer", rescued(names));
    const seen = new Map<string, boolean>(), shown = (id: string) => content.rooms.get(rt.state.room)!.def.characters!.some((c) => c.character === id && (!c.visibleIf || evalCondition(c.visibleIf, rt.state)));
    run([...OPEN, { do: "confirmBoard" }]);
    for (const step of [undefined, ...walk(PLACES)]) {
      if (step) run([step]);
      for (const { id, room } of FIXED) if (rt.state.room === room && shown(id)) seen.set(id, true);
    }
    for (const { at, name, id, second } of FIXED) {
      const free = names.includes(name);
      assert.deepEqual([seen.has(id), said.some((s) => s.startsWith(second)), said.some((s) => s.startsWith(FIRST[`leer-${at}`]!))], [!free, !free, free], `${name}, gerettet: ${names.join(", ")}`);
    }
    assert.deepEqual([errors, has("geloest")], [[], true]);
  }
});

test("FA-E-86: Die Treppe in der Halle führt nachts nirgends hin", () => {
  const { rt, run, errors } = night("halle", "k3-vor-keller", ["k3.r03.s1.frei", "k3.r03.s2.umweg"]);
  run([exit("hotspot-treppe")]);
  assert.deepEqual([rt.state.room, errors], ["halle", []]);
});

test("FA-E-86: Von den neun Gängen des Umwegs führen drei weiter, die anderen zurück an dieselbe Kreuzung", () => {
  const right = ["rechts", "links", "mitte"];
  for (const n of [1, 2, 3]) for (const side of ["links", "mitte", "rechts"]) {
    const { rt, run, has, errors } = night("kellerfluegel", "start", ["k3.r03.s2.umweg", `k3.r03.u2.kreuzung-${n}`]), good = right[n - 1] === side, name = `Kreuzung ${n}, ${side}`;
    run([exit(`hotspot-muendung-${side}`)]);
    const next = good ? n + 1 : n;
    assert.deepEqual([1, 2, 3].filter((k) => has(`u2.kreuzung-${k}`)), next > 3 ? [] : [next], name);
    assert.deepEqual([has("s2.frei"), has("u2.falsch-1"), has("schwarz"), rt.state.room, errors], [next > 3, !good, false, "kellerfluegel", []], name);
  }
});

test("FA-E-86: Jede Station fragt nur nach ihren eigenen Flags", () => {
  const scene = (id: string) => content.cutscenes.get(id)!, spot = (room: string, id: string) => content.rooms.get(room)!.def.hotspots![id]!;
  /** Wer die ganze Karte bewertet, darf alle Stationen kennen: der erste Satz nach dem Losgehen */
  const own: [number, unknown][] = [
    [1, [scene("k3-r03-s1").steps.slice(1), scene("k3-r03-u1-fenster"), scene("k3-r03-u1-fehler"), scene("k3-r03-e1"), spot("korridor", "hotspot-treppe"), spot("korridor", "hotspot-fenster")]],
    [2, [scene("k3-r03-s2"), scene("k3-r03-e2"), ...["links", "mitte", "rechts"].map((s) => spot("kellerfluegel", `hotspot-muendung-${s}`))]],
    [3, [scene("k3-r03-s3"), scene("k3-r03-tor"), scene("k3-r03-e3"), spot("rampe", "hotspot-tor"), spot("rampe", "hotspot-dienstplan"), spot("rampe", "hotspot-gang")]],
  ];
  for (const [n, parts] of own) {
    const read = [...JSON.stringify(parts).matchAll(/k3\.r03\.s(\d)\./g)].map((m) => Number(m[1]));
    assert.ok(read.length > 0 && read.every((k) => k === n), `Station ${n}: ${read.join(", ")}`);
  }
});

const DECISIONS = [
  { n: 1, room: "korridor", spawn: "von-treppe", start: exit("hotspot-treppe"), right: "nische", flags: ["k3.r03.s1.hilfe", "k3.r03.s1.frei"] },
  { n: 2, room: "kellerfluegel", spawn: "start", start: exit("hotspot-muendung-links"), right: "seite", flags: ["k3.r03.s2.frei"] },
  { n: 3, room: "rampe", spawn: "start", start: touch("hotspot-gang"), right: "licht", flags: ["k3.r03.s3.da", "k3.r03.s3.umweg"] },
];

/** Alle Folgen bis zur richtigen Antwort oder bis zu drei Handlungen. Horchen gibt es nur einmal. */
const sequences = (stone: string, right: string, done: string[] = []): string[][] =>
  done.length === 3 || done.at(-1) === right ? [done] : ["nische", "seite", stone, ...(done.includes("horchen") ? [] : ["horchen"])].flatMap((a) => sequences(stone, right, [...done, a]));

for (const { n, room, spawn, start, right, flags } of DECISIONS) test(`FA-E-86: Entscheidung ${n} gelingt genau mit der richtigen Antwort unter den ersten drei, sonst beginnt sie davor neu`, () => {
  const at = content.rooms.get(room)!.def.spawns[spawn]!;
  for (const bright of [true, false]) for (const answers of sequences(bright ? "licht" : "licht-matt", right)) {
    const { rt, run, has, errors } = night(room, spawn, [...flags, ...(bright ? ["k3.r03.licht"] : [])]), name = `${answers.join(", ")}${bright ? "" : ", Stein dunkel"}`;
    run([start, ...answers.map(choose)]);
    const good = answers.includes(right);
    assert.deepEqual([has(`e${n}.fertig`), has(`e${n}.laeuft`), has("schwarz"), has("neu-1"), errors], [good, false, false, !good, []], name);
    if (good) continue;
    assert.deepEqual([rt.state.room, rt.state.player.x, rt.state.player.y], [room, at.x, at.y], name);
    run([...(right === "licht" && !bright ? [LOAD] : []), start, choose(right)]);
    assert.ok(has(`e${n}.fertig`), `zweiter Versuch: ${name}`);
  }
});

test("FA-E-86: Wer sich im Kellerflügel an die Wand drückt, geht vorher zu ihr hin, zwischen zwei Gänge", () => {
  const { rt, run, errors } = night("kellerfluegel", "start", ["k3.r03.s2.frei"]), at: number[][] = [], looks: string[] = [];
  rt.events.on("say", ({ text }) => { if (text.startsWith("Glatte Wand.")) { at.push([rt.state.player.x, rt.state.player.y]); looks.push(rt.state.player.facing); } });
  run([exit("hotspot-muendung-links"), choose("nische"), choose("nische"), choose("nische")]);
  assert.deepEqual([at.length, errors], [3, []]);
  assert.deepEqual(looks, ["front", "front", "front"], "mit dem Rücken zur Wand");
  // Die Gänge sind 1,3 m breit, die Rückwand liegt bei 0. Näher als 1,2 m kommt niemand heran.
  const left = 300 + 130, right = 900 - 130;
  for (const [x, y] of at) assert.ok(x! > left && x! < right && y! <= 260, `${x}/${y}`);
});
