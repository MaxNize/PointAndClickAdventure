import assert from "node:assert/strict";
import test from "node:test";
import type { Condition, Room } from "@engine/core/schema/index.ts";
import { GAMES } from "../../../tools/lib/games.mjs";
import { loadGame } from "../../world/loadGame.ts";
import type { ComposedRoom } from "../../world/room3d.ts";
import type { Light } from "../../world/schema.ts";
import { rooms, worlds } from "../../world/testWorld.ts";
import { reduce } from "./sections.ts";
import { standIssues } from "./standIssues.ts";

const sun = { type: "sun", position: [5, 5, 0], target: [0, 0, 5], color: "#ffa050", intensity: 30, layer: "eins" } as Light;
const lights = { sonne: { ...sun, shadow: "static" }, tiefer: { ...sun, with: "sonne", layer: "zwei" }, blau: { type: "sun", with: "sonne", color: "#8080ff", intensity: 3, layer: "drei" } } as Record<string, Light>;
const flag = (name: string): Condition => ({ flag: name }), not = (c: Condition): Condition => ({ not: c });
/** `signals`: Bedingung je Lampe, `parts`: Raumteil je Lampe */
const found = (signals: Record<string, Condition>, parts: Record<string, Condition | undefined> = {}, lamps = lights, sinces: readonly string[] = []) => {
  const drive = (light: string) => ({ drives: [{ do: "light" as const, light }] });
  const room = { ...worlds.get("werkstatt")!, lights: lamps, signals: Object.fromEntries(Object.entries(signals).map(([n, when]) => [`s-${n}`, { when, ...drive(n) }])), parts: Object.fromEntries(Object.keys(parts).map((n) => [`p-${n}`, drive(n)])) } as ComposedRoom["room"];
  const def = { parts: Object.fromEntries(Object.entries(parts).map(([n, visibleIf]) => [`p-${n}`, { ...(visibleIf ? { visibleIf } : {}) }])) } as Pick<Room, "parts">;
  return standIssues("probe", { room, origins: new Map() } as ComposedRoom, def, sinces);
};
const EVENING = flag("abend"), LATER = flag("später");
const GOOD = { sonne: not({ any: [LATER, EVENING] }), tiefer: { all: [LATER, not(EVENING)] }, blau: EVENING };

test("FA-E-34: In jedem Spielstand ist genau ein Stand der Sonne an, oder die Lampe, die sie ablöst", () => {
  assert.deepEqual(found(GOOD), []);
  assert.deepEqual(found({ sonne: GOOD.sonne, tiefer: GOOD.tiefer }, { blau: EVENING }), [], "Raumteile zählen wie Signale");
  const both = found({ ...GOOD, tiefer: LATER, sonne: not(EVENING) });
  assert.deepEqual(both.map((i) => [i.code, i.path, i.message]), [["room3d.invalid", "lights.sonne", "Genau ein Stand der Sonne darf an sein. Gesetzt: „später“, an: sonne, tiefer"]]);
  assert.match(found({ ...GOOD, tiefer: { all: [LATER, not(EVENING), not(flag("wach"))] } })[0]!.message, /^Kein Stand der Sonne ist an .*„später“, „wach“$/);
  assert.match(found({ sonne: GOOD.sonne, blau: EVENING })[0]!.message, /kein Drive schaltet ihn/);
});

test("FA-E-34: Hängt eine Sonne an mehr Angaben, als sich durchspielen lassen, ist das ein Fund und kein Schweigen", () => {
  const many = (n: number) => found({ ...GOOD, blau: { any: [EVENING, { all: [EVENING, ...Array.from({ length: n - 2 }, (_, i) => flag(`f${i}`))] }] } });
  assert.deepEqual(many(12), []);
  assert.deepEqual(many(13).map((i) => [i.code, i.path]), [["room3d.invalid", "lights.sonne"]]);
  assert.match(many(13)[0]!.message, /13 Flags und Gegenständen, .*höchstens 12/);
});

test("FA-E-47: Eine Sonne kann an einer Mindestzahl hängen, auch hier fällt ein Doppelstand auf", () => {
  const late: Condition = { atLeast: { count: 2, of: [EVENING, LATER, flag("wach")] } };
  assert.deepEqual(found({ sonne: not(late), tiefer: late }), []);
  assert.match(found({ sonne: not({ all: [EVENING, LATER] }), tiefer: late })[0]!.message, /Gesetzt: .*an: sonne, tiefer$/);
});

test("FA-E-34: Teilen sich zwei Stände eine Schicht, trägt nur einer zum Gebackenen bei", () => {
  const share = (more: Partial<Light>) => found(GOOD, {}, { ...lights, tiefer: { ...lights.tiefer!, layer: "eins", ...more } });
  assert.deepEqual(share({}).map((i) => [i.code, i.path]), [["room3d.invalid", "lights.tiefer"]]);
  assert.match(share({})[0]!.message, /Schicht „eins“ mit „sonne“.*bakeGain/);
  assert.deepEqual([...share({ bakeGain: 0.001 }), ...share({ bake: "none" })], []);
});

test("FA-E-34: Räume ohne Stände und die eingecheckten Räume sind fehlerfrei", () => {
  for (const [id, room] of rooms) assert.deepEqual(standIssues(id, room, {} as Pick<Room, "parts">), []);
});

/** Zwei Kapitel übereinander, je sechs eigene Angaben. Ohne Abschnitte wären es 14. */
const SINCES = ["k1.an", "k2.an"], own = (chapter: string) => Array.from({ length: 6 }, (_, i) => flag(`${chapter}.${i}`));
const since = (name: string, now: Condition, old: Condition): Condition => ({ any: [{ all: [flag(name), now] }, { all: [not(flag(name)), old] }] });
const switched = (now: Condition, old: Condition, other = not(now)) => ({ sonne: since("k2.an", other, not(old)), tiefer: since("k2.an", now, old) });
const layered = (signals: Record<string, Condition>, sinces: readonly string[] = SINCES) => found(signals, {}, { sonne: lights.sonne!, tiefer: lights.tiefer! }, sinces);

test("FA-E-34: In einem Spiel aus Schichten zählen höchstens 12 Angaben je Kapitel, nicht über alle Kapitel zusammen", () => {
  const good = switched({ any: own("neu") }, { any: own("alt") }), many = { any: [...own("neu"), ...own("noch"), flag("eins.mehr")] };
  assert.deepEqual(layered(good), []);
  assert.match(layered(good, [])[0]!.message, /hängen an 13 Flags/, "ohne Schichten bleibt es bei einer Grenze für alles");
  assert.match(layered(switched(many, EVENING))[0]!.message, /hängen ab „k2\.an“ an 13 Flags und Gegenständen, .*höchstens 12/);
  assert.match(layered(switched(EVENING, many))[0]!.message, /hängen vor „k2\.an“ an 13 Flags/);
});

test("FA-E-34: Ein Doppelstand fällt in jedem Kapitel auf, der Fund nennt dessen Flag", () => {
  assert.equal(layered(switched(LATER, EVENING, { any: [LATER, not(LATER)] }))[0]!.message, "Genau ein Stand der Sonne darf an sein. Gesetzt: „k2.an“, „später“, an: sonne, tiefer");
  assert.match(layered({ ...switched(LATER, EVENING), sonne: since("k2.an", not(LATER), { any: [not(EVENING), LATER] }) })[0]!.message, /Gesetzt: „abend“, „später“, an: sonne, tiefer$/);
  // Nur im mittleren Kapitel falsch: Weder ohne Flags noch mit allen fiele es auf.
  const middle: Condition = { all: [flag("k1.an"), not(flag("k2.an")), EVENING] };
  assert.match(layered({ sonne: { any: [EVENING, not(EVENING)] }, tiefer: middle })[0]!.message, /Gesetzt: „k1\.an“, „abend“, an: sonne, tiefer$/);
});

test("FA-E-34: Es entfallen genau die Spielstände, in denen ein Kapitel ohne das darunter begonnen hätte", () => {
  const flags = [...SINCES, "abend", "später"], [k1, k2] = SINCES.map(flag) as [Condition, Condition];
  const all = Array.from({ length: 2 ** flags.length }, (_, bits) => new Set(flags.filter((_, i) => bits & (1 << i)))), possible = all.filter((s) => s.has("k1.an") || !s.has("k2.an"));
  assert.deepEqual([all.length, possible.length], [16, 12]);
  // Je ein Doppelstand in genau einem Spielstand: Jeder mögliche ist ein Fund, jeder unmögliche keiner.
  for (const state of all) {
    const exact: Condition = { all: flags.map((f) => (state.has(f) ? flag(f) : not(flag(f)))) };
    assert.equal(layered({ sonne: { any: [k1, not(k1), k2] }, tiefer: exact }).length, possible.includes(state) ? 1 : 0, [...state].join(", "));
    assert.equal(layered({ sonne: { any: [k1, not(k1), k2] }, tiefer: exact }, []).length, 1, "ohne Schichten zählt jeder");
  }
});

test("FA-E-34: Feste Flags kürzen jede Art von Bedingung, ohne ihren Wert zu ändern", () => {
  const [a, b, c]: Condition[] = [EVENING, LATER, { hasItem: "lampe" }], on = flag("an"), off = flag("aus"), fixed = new Map([["an", true], ["aus", false]]);
  const least = (count: number, ...of: Condition[]): Condition => ({ atLeast: { count, of } });
  const cases: [Condition, Condition | boolean][] = [
    [on, true], [off, false], [a!, a!], [c!, c!], [not(off), true], [not(a!), not(a!)], [{ all: [on, a!] }, { all: [a!] }], [{ all: [off, a!] }, false], [{ any: [on, a!] }, true], [{ any: [off, a!] }, { any: [a!] }], [{ any: [off, not(on)] }, false],
    [least(2, on, a!, b!), least(1, a!, b!)], [least(2, off, a!, b!), least(2, a!, b!)], [least(2, on, not(off), a!), true], [least(2, off, off, a!), false],
  ];
  for (const [cond, want] of cases) assert.deepEqual(reduce(cond, fixed), want, JSON.stringify(cond));
});

test("FA-E-34: Die Kapitel gelten nacheinander: Kein Inhalt setzt oder löscht das Flag eines Kapitels, nur dessen Anfang", () => {
  const chapters: string[] = [];
  for (const game of Object.values(GAMES)) {
    const { world, files } = loadGame(game), sinces = world.sinces.map(String);
    const changes = (json: unknown): string[] => (typeof json !== "object" || json === null ? [] : [...("type" in json && "flag" in json && sinces.includes(String(json.flag)) ? [`${String(json.type)} ${String(json.flag)}`] : []), ...Object.values(json).flatMap(changes)]);
    // Der Anfang jedes Kapitels setzt sein eigenes Flag und dazu die aller Kapitel darunter, sonst fasst sie nichts an.
    const starts = sinces.flatMap((_, top) => sinces.slice(0, top + 1).map((name) => `setFlag ${name}`));
    assert.deepEqual(Object.values(files).flatMap(changes).sort(), starts.sort(), sinces.join(", "));
    if (sinces.length > chapters.length) chapters.splice(0, chapters.length, ...sinces);
  }
  assert.deepEqual(chapters.slice(0, 3), [1, 2, 3].map((n) => `kapitel${n}.begonnen`));
});
