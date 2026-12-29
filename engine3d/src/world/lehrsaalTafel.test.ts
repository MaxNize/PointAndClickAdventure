// Die Tafel im Lehrsaal zeigt zu jeder Zeit genau ein Bild. Nur Honors Rechnung steht neben dem von Creare Creta.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { type Chalk } from "../../assets-src/kit/chalk.ts";
import { AXIS, yearX } from "../../assets-src/tafel/geschichte.ts";
import { PICTURES } from "../../assets-src/tafel/pictures.ts";
import { createRuntime } from "@engine/core/runtime/runtime.ts";
import { isVisible } from "@engine/core/state/conditions.ts";
import { DEFAULTS, playStep, settle } from "@engine/core/walkthrough/settle.ts";
import { ROOT } from "../../tools/lib/alias.mjs";
import { content, DARK, LIGHT, play, roomOf, writtenOn } from "./kapitel1Stage.ts";

const W1 = [...LIGHT, "k1.r01.geloest"], W2 = [...W1, "zeit.s1w2"], W4 = [...W1, "k1.w2.freunde", "zeit.s1w4"], S2 = [...W1, "k1.w2.freunde", "k1.w4.leihzettel"];
const TIMES: [when: string, flags: string[], shown: string[]][] = [
  ["erste Vorlesung", LIGHT, ["tafel-grundlagen"]], ["verdunkelt", DARK, ["tafel-grundlagen"]], ["bei Creare Creta", W1, ["tafel-techniken"]],
  ["Honor am Blei", W2, ["tafel-techniken", "tafel-honor"]], ["Trends", [...W2, "k1.w2.freunde"], ["tafel-trends"]],
  ["bei Memoria Pulvis", W4, ["tafel-geschichte"]], ["nach ihrer Stunde", [...W1, "k1.w2.freunde", "k1.w4.leihzettel", "zeit.s1w6"], ["tafel-geschichte"]],
  ["Incendiumkunde", [...S2, "zeit.s2w1"], ["tafel-incendiumkunde"]], ["Heilkunde", [...S2, "zeit.s2w5"], ["tafel-heilkunde"]], ["Techniken im Frühjahr", [...S2, "zeit.s2w5", "k1.s2.w6"], ["tafel-techniken"]],
  ["Woche 10", [...S2, "k1.s2.w6", "zeit.s2w10"], ["tafel-techniken"]], ["Plakettenkunde", [...S2, "k1.s2.w6", "zeit.s2w14"], ["tafel-plakettenkunde"]],
];

test("FA-E-40: Auf der Tafel steht in jeder Stunde das passende Bild", (t) => {
  const game = play(t), parts = Object.entries(roomOf("lehrsaal").parts ?? {}).filter(([name]) => name.startsWith("tafel-"));
  assert.equal(parts.length, 8);
  for (const [when, flags, shown] of TIMES) {
    game.enter("lehrsaal", flags);
    assert.deepEqual(parts.filter(([, p]) => isVisible(p.visibleIf, game.state)).map(([name]) => name), shown, when);
  }
});

test("FA-E-40: Was Vita an der Tafel vorliest, steht in dieser Stunde wirklich dort", () => {
  const said = TIMES.map(([when, flags, shown]) => {
    const runtime = createRuntime(content, { room: "lehrsaal", spawn: "von-lehrgang" }), lines: string[] = [];
    runtime.events.on("say", ({ text }) => lines.push(text));
    for (const flag of flags) runtime.setFlag(flag);
    runtime.runEffects(roomOf("lehrsaal").hotspots!["hotspot-tafel"]!.verbs.look!);
    assert.equal(lines.length, 1, when);
    const board = shown.flatMap(writtenOn).join("\n").toLowerCase(), quotes = [...lines[0]!.matchAll(/„([^“]+)“/g)].map((m) => m[1]!);
    for (const quote of quotes) assert.ok(board.includes(quote.toLowerCase()), `${when}: „${quote}“ steht nicht auf der Tafel`);
    // Honors Rechnung hat keine Überschrift, der Satz nennt ihn selbst
    assert.ok(quotes.length || (shown.includes("tafel-honor") && lines[0]!.includes("Honor")), `${when}: Der Satz nennt nichts vom Bild`);
    return lines[0]!;
  });
  // Neues Bild, neuer Satz: gleich bleibt er nur, solange auch das Bild gleich bleibt
  TIMES.forEach(([when, , shown], i) => TIMES.slice(0, i).forEach(([, , before], k) => assert.equal(said[i] === said[k], String(shown) === String(before), when)));
});

test("FA-E-40: Auf dem ganzen Lösungsweg steht in jeder Stunde des zweiten Semesters ihr eigenes Bild", () => {
  const LESSONS: Record<string, string> = { incendiumkunde: "tafel-incendiumkunde", "heilkunde-beginn": "tafel-heilkunde", "r06-unfall": "tafel-techniken", "plus-beginn": "tafel-techniken", plakettenkunde: "tafel-plakettenkunde" };
  const { startRoom: room, startSpawn: spawn } = content.game!, runtime = createRuntime(content, { room, spawn }), seen: Record<string, string> = {};
  const shown = () => Object.entries(roomOf("lehrsaal").parts!).filter(([name, p]) => name.startsWith("tafel-") && isVisible(p.visibleIf, runtime.state)).map(([name]) => name).join();
  runtime.events.on("cutsceneStarted", ({ cutscene }) => { if (cutscene in LESSONS) seen[cutscene] = `${runtime.state.room === "lehrsaal" ? "" : "nicht im Lehrsaal: "}${shown()}`; });
  runtime.start(); settle(runtime, DEFAULTS);
  const { steps } = JSON.parse(fs.readFileSync(path.join(ROOT, "kapitel1/content/walkthrough.json"), "utf8")) as { steps: unknown[] };
  for (const step of steps) { playStep(runtime, step, DEFAULTS); settle(runtime, DEFAULTS); }
  assert.deepEqual(seen, LESSONS);
});

test("FA-E-40: Auf Memorias Zeitleiste steht nur, was sie in der Stunde auch sagt, und jedes Jahr an seiner Stelle", () => {
  const texts = (value: unknown): string[] => (Array.isArray(value) ? value.flatMap(texts) : typeof value === "object" && value ? Object.entries(value).flatMap(([k, v]) => (k === "text" ? [String(v)] : texts(v))) : []);
  const said = [content.cutscenes.get("leihzettel"), roomOf("lehrsaal").characters?.filter(({ character }) => character.startsWith("memoria"))].flatMap(texts).join(" ");
  const years = [...new Set(writtenOn("tafel-geschichte").flatMap((t) => t.match(/\d+/g) ?? []).map(Number))].filter((y) => y === 0 || y % 50 !== 0);
  // 511 ist das Jahr der Handlung (docs/creative/story/story-outline/timeline.md)
  assert.deepEqual(years.filter((y) => y !== AXIS.last && !new RegExp(`\\b${y}\\b`).test(said)), [], "Jahre, die niemand nennt");
  assert.deepEqual(years.sort((a, b) => a - b), [0, 1, 2, 212, 409, 489, 511]);
  const lines: [number, number][][] = [], c = new Proxy({}, { get: (_, key) => (path: unknown) => { if (key === "line") lines.push(path as [number, number][]); return 0; } }) as Chalk;
  PICTURES.geschichte(c);
  for (const path of lines) for (const [i, [x, y]] of path.entries()) if (i > 0) assert.ok(x === path[i - 1]![0] || y === path[i - 1]![1], "Eine Linie ist nicht mit dem Lineal gezogen");
  // Jahr 2 steht unter Jahr 1, die beiden trennen an der Achse 4 mm
  for (const year of years.filter((y) => y !== 2)) assert.ok(lines.some((path) => path.some(([x, y]) => Math.abs(x - yearX(year)) < 1e-9 && Math.abs(y - AXIS.y) < 0.09)), `Das Jahr ${year} hat keinen Strich an der Achse`);
});
