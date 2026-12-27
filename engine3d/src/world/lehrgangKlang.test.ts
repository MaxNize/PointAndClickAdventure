// Klang des Lehrgangs: jede Jahreszeit für sich, Unterricht hinter der Tür, Guttas Pfeifen und die Enge beim Streit am Fenster (K1-R09).
import assert from "node:assert/strict";
import test from "node:test";
import { evalCondition } from "@engine/core/state/conditions.ts";
import { GAMES } from "../../tools/lib/games.mjs";
import { BLOCKS, renderBlock } from "../features/sound/blocks/index.ts";
import { EAVES, GUTTA_SHARP, GUTTA_TUNE } from "../features/sound/blocks/lehrgang.ts";
import { SONG } from "../features/sound/blocks/platz.ts";
import { cueFor, DOOR_OPEN, DOOR_SHUT, doorNames, planRoom } from "../features/sound/cues.ts";
import { filter, rmsOf } from "../features/sound/dsp.ts";
import { doorFrom } from "./doors.ts";
import { createRoomDrives } from "./drives.ts";
import { loadGame } from "./loadGame.ts";

const { worlds, content } = loadGame(GAMES.kapitel1!);
const roomOf = (id: string) => worlds.get(id)!, defOf = (id: string) => content.rooms.get(id)!.def, state = (flags: string[]) => ({ flags: new Set(flags), inventory: new Map<string, number>() });
/** Dauerklänge und Klänge im Takt, die mit diesen Flags laufen */
function running(id: string, ...flags: string[]) {
  const drives = createRoomDrives(roomOf(id), defOf(id)), { loops, timed } = planRoom(roomOf(id));
  drives.sync(state(flags), { snap: true });
  return [...loops, ...timed].filter((c) => drives.isOn("sounds", c.key));
}
const keys = (...flags: string[]) => running("lehrgang", ...flags).map((c) => c.key).sort();
/** Wie laut es ist, wenn gerade nichts Einzelnes klingt, in dB */
const ground = (...flags: string[]) => 20 * Math.log10(Math.hypot(...running("lehrgang", ...flags).filter((c) => c.block.kind === "loop").map((c) => c.def.gain * c.block.level)));

/** Spielstände in der Reihenfolge des Kapitels */
const W1 = ["zeit.s1w1"], LEARNED = ["vorlesung.professor-da", "vorlesung.vorbei"], PRAYED = [...LEARNED, "gebet.gesprochen"], TECH = [...PRAYED, "zeit.s1w1-techniken"];
const W2 = [...PRAYED, "k1.r01.geloest", "zeit.s1w2"], W2DAY = [...W2, "k1.r02.vorbei"], STIR = [...W2DAY, "k1.r03.begonnen"], DUSK = [...STIR, "k1.r03.vorbei"];
const LATER = [...DUSK.filter((f) => f !== "zeit.s1w2"), "ordo.gesehen"], W4 = [...LATER, "zeit.s1w4"], QUARREL = [...W4, "k1.r09.begonnen"], NARROW = [...QUARREL, "plus.vorgestellt"];
const AFTER = [...NARROW, "k1.r09.geloest"], W6 = [...AFTER.filter((f) => f !== "zeit.s1w4"), "zeit.s1w6"], WINTER = [...LATER, "zeit.s1w19"], SPRING = [...LATER, "zeit.s2w1"], SUMMER = [...LATER, "zeit.s2w14"];
const HERE = ["akademie", "fenster-wind", "raumton", "zettel"], STONE = "vitrine-stein";
const EXPECTED: [string, string[], string[]][] = [
  ["Woche 1, der Saal wartet", W1, [...HERE, "gutta-pfeift", "saal-wartet"]],
  ["Gutta steht selbst im Gang", [...W1, ...LEARNED], HERE],
  ["der Professor fehlt", TECH, [...HERE, "gutta-pfeift"]],
  ["Creare Creta ist da", [...TECH, "k1.r01.geloest"], [...HERE, "gutta-pfeift", "saal-wartet"]],
  ["Woche 2, abends bei Honor", W2, ["fenster-wind", "gutta-pfeift", "raumton"]],
  ["Woche 2, vor Trends in Alchemie", W2DAY, [...HERE, "gutta-pfeift", "saal-wartet"]],
  ["am Abend danach", DUSK, ["fenster-abendwind", "haus-knackt", "raumton", "tuerstock-knackt", STONE]],
  ["Woche 4, Geschichte", W4, [...HERE, "blatt-klopft", "gutta-pfeift", STONE, "vorlesung"]],
  ["der Streit beginnt", QUARREL, ["fenster-wind", "raumton"]],
  ["Plus hat sich vorgestellt", NARROW, ["fenster-wind-fern", "raumton-leise"]],
  ["Plus ist gegangen", AFTER, [...HERE, "blatt-klopft", "gutta-pfeift", STONE, "vorlesung"]],
  ["Woche 6, es regnet", W6, [...HERE.filter((k) => k !== "fenster-wind"), "blatt-klopft", "fenster-regen", "gutta-pfeift", STONE]],
  ["Winter", WINTER, ["fenster-schnee", "raumton-leise", "schnee-rutscht", STONE]],
  ["Frühling", SPRING, ["akademie", "fenster-traufe", "gutta-pfeift", "meise", "raumton", STONE, "zettel"]],
  ["Sommernacht", SUMMER, ["fenster-nacht", "haus-knackt", "raumton", STONE]],
];
for (const [when, flags, expected] of EXPECTED) test(`FA-E-36: Lehrgang, ${when}: genau diese Klänge laufen`, () => assert.deepEqual(keys(...flags), [...expected].sort()));

test("FA-E-36: Der Klang am Fenster wechselt mit denselben Flags wie das Licht", () => {
  const { signals } = roomOf("lehrgang");
  for (const season of ["regen", "abend", "winter", "fruehling", "sommernacht"]) assert.deepEqual(signals[`klang-${season}`]!.when, signals[season]!.when, season);
  for (const [when, flags] of EXPECTED) assert.equal(keys(...flags).filter((k) => k.startsWith("fenster-")).length, 1, when);
});

test("FA-E-36: Am Abend wird es leiser, im Schnee am leisesten, und Schritte liegen immer darüber", () => {
  const [day, dusk, snow] = [ground(...W4), ground(...DUSK), ground(...WINTER)];
  assert.ok(dusk < day - 1.5 && snow < dusk - 5, `${day.toFixed(1)}, ${dusk.toFixed(1)}, ${snow.toFixed(1)} dB`);
  const { def } = planRoom(roomOf("lehrgang")).floors[0]!, step = 20 * Math.log10(def.gain * BLOCKS[def.sound]!.level);
  for (const [when, flags] of EXPECTED) assert.ok(step > ground(...flags) + 12, when);
});

test("FA-E-36: Beim Streit wird der Gang eng: Erst schweigt das Haus, dann treten Wind und Raumton zurück, ohne Musik", () => {
  const cues = planRoom(roomOf("lehrgang"));
  assert.equal(cues.music, undefined);
  assert.ok(ground(...NARROW) < ground(...QUARREL) - 10 && ground(...AFTER) > ground(...NARROW) + 10, `${ground(...QUARREL)}, ${ground(...NARROW)}`);
  // Dieselben Bausteine, nur leiser: Der Wind setzt nicht neu ein, er geht weg.
  for (const [near, far] of [["fenster-wind", "fenster-wind-fern"], ["raumton", "raumton-leise"]] as const) assert.equal(roomOf("lehrgang").sounds[near]!.sound, roomOf("lehrgang").sounds[far]!.sound);
  // Ofen und Kessel des Lehrsaals dringen durch die Tür. Auch sie treten zurück.
  assert.deepEqual(running("lehrsaal", ...QUARREL).map((c) => c.key).sort(), ["kessel", "kessel-blubb-fern", "ofen-fern", "planetenwerk-fern"]);
  assert.deepEqual(running("lehrsaal", ...AFTER).map((c) => c.key).sort(), ["kessel", "kessel-blubb", "ofen", "planetenwerk"]);
});

test("FA-E-36: Unterricht klingt nur, wenn der Lehrsaal offen ist, und durch die Tür dringt kein Wort", () => {
  const { exit } = defOf("lehrgang").hotspots!["hotspot-tuer-lehrsaal"]!;
  for (const [when, flags] of EXPECTED) if (keys(...flags).some((k) => k === "saal-wartet" || k === "vorlesung")) assert.ok(evalCondition(exit!.if!, state(flags)), when);
  for (const name of ["saal-wartet", "vorlesung-dumpf"]) {
    const { rate, channels: [x] } = renderBlock(name), high = filter(filter(x!.slice(), rate, "high", 1000), rate, "high", 1000);
    assert.ok(rmsOf([high]) < 0.06 * rmsOf([x!]), name);
  }
});

test("FA-E-36: Während Dominaes Hand leer bleibt, dringt aus dem Gang nichts in den Lehrsaal", () => {
  assert.deepEqual(running("lehrgang", ...STIR, "k1.r03.still").filter((c) => c.def.node && c.block.kind === "loop"), []);
});

test("FA-E-36: Gutta pfeift das Lied vom Platz, jede Mollterz zu hoch, und nur, wenn er in seinem Zimmer ist", () => {
  const line = SONG.slice(0, GUTTA_TUNE.length).map(([step]) => step);
  assert.deepEqual(GUTTA_TUNE.map(([step]) => step), line.map((step) => (step === 3 ? 3 + GUTTA_SHARP : step)));
  assert.equal(line.filter((step) => step === 3).length, 3);
  // Zwischen kleiner und großer Terz: hörbar daneben, aber auf der fröhlichen Seite.
  assert.ok(GUTTA_SHARP >= 0.6 && GUTTA_SHARP <= 0.9);
  // Die beiden langen Töne stehen sieben und zwei Halbtöne über dem Grundton, höchstens einen Viertelton daneben.
  for (const variant of [0, 1, 2]) {
    const { rate, channels: [x] } = renderBlock("gutta-pfeift", variant), pitch = (from: number, to: number) => { const part = x!.subarray(Math.round(from * rate), Math.round(to * rate)); return part.reduce((n, v, i) => n + Number(i > 0 && v >= 0 && part[i - 1]! < 0), 0) / (to - from); };
    for (const [from, to, step] of [[1.2, 1.38, 7], [2.95, 3.1, 2]] as const) assert.ok(Math.abs(12 * Math.log2(pitch(from, to) / 1174.66) - step) < 0.5, `Fassung ${variant}: ${pitch(from, to)} Hz bei ${from} s`);
  }
  const gutta = defOf("lehrgang").characters!.find((c) => c.character === "cognitio-gutta-professor")!;
  for (const [when, flags] of EXPECTED) if (evalCondition(gutta.visibleIf!, state(flags))) assert.ok(!keys(...flags).includes("gutta-pfeift"), when);
  assert.ok(evalCondition(gutta.visibleIf!, state([...W1, ...LEARNED])));
});

test("FA-E-36: Vita hört Gutta an seiner Tür genau dann pfeifen, wenn er wirklich pfeift", () => {
  type Step = { type: string; text?: string; cond?: Parameters<typeof evalCondition>[0]; then?: Step[]; else?: Step[] };
  const said = (steps: Step[], flags: string[]): string => steps.map((s) => (s.type === "if" ? said((evalCondition(s.cond!, state(flags)) ? s.then : s.else) ?? [], flags) : s.text ?? "")).join(" ");
  const steps = defOf("lehrgang").hotspots!["hotspot-guttas-tuer"]!.verbs.open as unknown as Step[];
  for (const [when, flags] of EXPECTED) assert.equal(said(steps, flags).includes("pfeift"), keys(...flags).includes("gutta-pfeift"), when);
});

test("FA-E-36: Guttas Tür: Mit dem Lichtspalt geht sie hörbar auf und wieder zu, dazwischen brennt seine Lampe", () => {
  const drives = createRoomDrives(roomOf("lehrgang"), defOf("lehrgang")), on = (...flags: string[]) => { drives.sync(state([...DUSK, ...flags])); return planRoom(roomOf("lehrgang")); };
  const now = (...flags: string[]) => { const { switched, loops } = on(...flags); return [...switched, ...loops].filter((c) => c.key.startsWith("guttas-") && drives.isOn("sounds", c.key)).map((c) => c.key).sort(); };
  assert.deepEqual([now("gutta.tuer-offen"), now()], [["guttas-lampe", "guttas-tuer-auf"], ["guttas-tuer-zu"]]);
  assert.ok(cueFor(planRoom(roomOf("lehrgang")), "hotspot-guttas-tuer-open"));
});

test("FA-E-36: Jede Tür des Lehrgangs geht hörbar auf und zu, von beiden Seiten. Schneidet sie, fällt sie nur zu", () => {
  const doors = Object.values(defOf("lehrgang").hotspots!).flatMap((h) => (h.exit && !(h.exit.room in roomOf("lehrgang").passages) ? [h.exit.room] : []));
  assert.ok(doors.length >= 3);
  for (const room of doors) for (const [from, to] of [["lehrgang", room], [room, "lehrgang"]] as const) {
    assert.equal(cueFor(planRoom(roomOf(from)), ...doorNames(DOOR_OPEN, to)) !== undefined, doorFrom(worlds, from, to)!.how === undefined, `${from} nach ${to}: auf`);
    assert.ok(cueFor(planRoom(roomOf(to)), ...doorNames(DOOR_SHUT, from)), `${from} nach ${to}: zu`);
  }
});

test("FA-E-36: Die Traufe tropft an drei Stellen in eigenem Takt, und jeder schließt sich mit der Schleife", () => {
  const every = EAVES.map(([seconds]) => seconds);
  for (const s of every) assert.ok(Math.abs((BLOCKS["fenster-tauwetter"]!.seconds / s) % 1) < 1e-9, `${s} s`);
  assert.equal(new Set(every).size, 3);
});
