// Der Schluss von Kapitel 3, ohne Browser: Welche Bilder und Sätze kommen in welchem Spielstand, und in welchem Zustand sind die Figuren?
// Erkannt wird alles am Inhalt, nicht an den Namen der Epiloge und Bilder: Wie die Folge auf Dateien verteilt ist, zählt nicht.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { readEpilog, type Shadow } from "@engine/core/epilogs/epilog.ts";
import { createRuntime, type Runtime } from "@engine/core/runtime/runtime.ts";
import { applySavedState } from "@engine/core/save/loadState.ts";
import { DEFAULTS, playStep, settle } from "../../../tools/content/demoPlay.mjs";
import { ROOT } from "../../tools/lib/alias.mjs";
import { GAMES } from "../../tools/lib/games.mjs";
import { readWays } from "../../tools/lib/ways.mjs";
import { loadGame } from "./loadGame.ts";

const game = loadGame(GAMES.kapitel3), WAYS = readWays(path.join(ROOT, "kapitel3/wege")).filter(({ name }) => /^(stand|s6w5)-/.test(name));
const NAMES = ["honor", "dominae", "venia", "salus", "gloria", "fortuna", "semper", "plus", "placere", "regina"];
/** Erster und letzter Satz je Ende */
const FRAME = { a: ["Niemand friert mehr.", "und halte noch seine Hand"], b: ["Seine Hände bleiben zu.", "Es gibt, was es kann. Mehr verlangt niemand."] };
type Seen = { text: string; figures: Shadow[] };

/** Wie `settle`, aber jedes Bild eines Epilogs erscheint: Weiter geht es mit `skip` wie im Spiel. */
function rest(rt: Runtime): void {
  for (let t = 0; t <= DEFAULTS.maxStepMs; t += DEFAULTS.tickMs) {
    while (rt.state.epilog) assert.ok(rt.dispatch({ type: "skip", line: true }).ok);
    if (settle(rt, { ...DEFAULTS, maxStepMs: 0 })) return;
    rt.tick(DEFAULTS.tickMs);
  }
  assert.fail("kommt nicht zur Ruhe");
}

/** Spielt einen Weg und merkt sich jedes Bild nach der Wahl am Schluss. Davor zeigen die ganzen Wege schon andere Epiloge. */
function watch(name: string, change = (flags: string[]) => flags) {
  const { way } = WAYS.find((w) => w.name === name)!, rt = createRuntime(game.content, { room: game.content.game!.startRoom, spawn: game.content.game!.startSpawn }), seen: Seen[] = [], said: string[] = [];
  rt.start();
  rest(rt);
  if (way.from) applySavedState(rt, { schemaVersion: 1, inventory: [], ...way.from, flags: change(way.from.flags ?? []) } as never);
  rt.events.on("epilogStep", () => {
    const { text, figures } = readEpilog(rt.content, rt.state)!;
    if (rt.state.flags.has("k3.wahl.a") || rt.state.flags.has("k3.wahl.b")) seen.push({ text, figures: figures! });
  });
  rt.events.on("say", ({ text }) => void said.push(text));
  for (const step of way.steps!) {
    assert.deepEqual(playStep(rt, step, DEFAULTS), { ok: true }, `${name}: ${JSON.stringify(step)}`);
    rest(rt);
  }
  return { seen, said, ended: rt.state.ended, flags: rt.state.flags, end: rt.state.flags.has("k3.wahl.a") ? "a" : "b" } as const;
}

const shown = ({ figures }: Seen) => figures.map(({ figure, as, own }) => `${figure}:${as}${own ? "+" : ""}`), named = ({ text }: Seen, name: string) => text.toLowerCase().includes(name);

/** Ende a: zehn Bilder mit allen in Gold. Wer gerettet ist, zeigt in seinem Bild kurz seine Farbe, zu den anderen steht nur ihr Name da. Rückgabe: wer gerettet aussieht */
function savedInGold(seen: Seen[]): string[] {
  const rows = seen.filter(({ figures }) => figures.length === NAMES.length);
  return NAMES.filter((name, i) => {
    const own = rows[i]!.figures[i]!.own;
    assert.deepEqual(shown(rows[i]!), NAMES.map((x) => `${x}:golden${x === name && own ? "+" : ""}`));
    assert.equal(named(rows[i]!, name), !own, `${name}: ${rows[i]!.text}`);
    return own;
  });
}

/** Ende b: jede Figur bei ihrer Arbeit oder allein als leerer Umriss, eine kann mehrere Sätze haben. Rückgabe: wer gerettet aussieht */
function savedAtWork(seen: Seen[]): string[] {
  const own = seen.filter(({ figures }) => NAMES.includes(figures[0]!.figure)), first = own.filter((s, i) => s.figures[0]!.figure !== own[i - 1]?.figures[0]!.figure);
  assert.deepEqual(first.map(({ figures }) => figures[0]!.figure), NAMES);
  return NAMES.filter((name, i) => {
    const filled = first[i]!.figures[0]!.as === "filled";
    for (const s of own.filter(({ figures }) => figures[0]!.figure === name)) assert.deepEqual(s.figures.map(({ as }) => as), filled ? ["filled", "filled"] : ["outline"]);
    assert.equal(named(first[i]!, name), filled, `${name}: ${first[i]!.text}`);
    return filled;
  });
}
const looksSaved = { a: savedInGold, b: savedAtWork };

test("FA-E-79: Der Abspann von Kapitel 3 zeigt jede der zehn Figuren genau einmal, wer gerettet ist, anders als die anderen", async (t) => {
  assert.ok(WAYS.length >= 11);
  for (const { name } of WAYS) await t.test(name, () => {
    const { seen, end, flags, ended } = watch(name);
    assert.deepEqual([seen[0]?.text, seen.at(-1)?.text, ended], [...FRAME[end], true]);
    assert.deepEqual(looksSaved[end](seen), NAMES.filter((n) => flags.has(`rettung.${n}`)));
  });
});

test("FA-E-79: Ist nur eine Figur gerettet, ist es im Abspann von Kapitel 3 genau diese", () => {
  for (const way of ["s6w5-a", "s6w5-b-wie"]) for (const one of NAMES) {
    const { seen, end } = watch(way, (flags) => [...flags.filter((f) => !f.startsWith("rettung.")), `rettung.${one}`]);
    assert.deepEqual(looksSaved[end](seen), [one], `${way}: ${one}`);
    assert.ok(!seen.some(({ text }) => text.startsWith("Fides Stannum")), `${way}: ${one}`);
  }
});

test("FA-E-86: Was am Schluss von Kapitel 3 zu lesen ist, hängt am Spielstand", () => {
  const all = new Map(WAYS.map(({ name }) => [name, watch(name)])), has = (name: string, start: string) => all.get(name)!.seen.some(({ text }) => text.startsWith(start)), says = (name: string, start: string) => all.get(name)!.said.filter((s) => s.startsWith(start)).length;
  assert.deepEqual(["s6w5-b-wie", "s6w5-b-morgen", "s6w5-b-lied"].map((n) => [has(n, "Auf dem Pflaster liegen zwei"), has(n, "Auf dem Pflaster liegt ein"), has(n, "Fides Stannum")]), [[true, false, true], [true, false, true], [false, true, true]]);
  assert.deepEqual(["s6w5-a", "s6w5-a-gesperrt"].map((n) => [has(n, "„Alles, Mutter"), has(n, "„Die hier hat")]), [[true, false], [false, true]]);
  assert.deepEqual(["s6w5-b-wie", "s6w5-b-morgen"].map((n) => [says(n, "Sie haben „dich“"), says(n, "Sie haben mir gesagt")]), [[0, 0], [1, 1]]);
  assert.deepEqual(["Da war ein Grund", "Mein Mund geht auf", "Assentior wartet."].map((s) => says("s6w5-a-gesperrt", s)), [1, 0, 2]);
  assert.deepEqual([says("s6w5-a", "Da war ein Grund"), says("stand-knapp-zu", "Mein Mund geht auf"), says("stand-dunkel", "Da war ein Grund")], [0, 1, 1]);
});

/** Alle Sätze einer Inhaltsdatei in ihrer Reihenfolge, mit Sprecher */
const texts = (v: unknown): string[] => (v && typeof v === "object" ? [...("text" in v && typeof v.text === "string" ? [`${"speaker" in v ? String(v.speaker) : ""}|${v.text}`] : []), ...Object.values(v).flatMap(texts)] : []);
const TOLD = ["dialogs/s6w5-ankunft", "dialogs/s6w5-wahl", "dialogs/s6w5-wahl-2", "cutscenes/s6w5-a", "epilogs/schluss-a", "cutscenes/s6w5-b", "dialogs/s6w5-letztes", "epilogs/schluss-b"];

// Ändert jemand einen Satz mit Absicht, gehört der neue Wert hierher.
test("FA-E-86: Wortlaut und Reihenfolge der Sätze am Schluss von Kapitel 3 bleiben, wie sie abgenommen sind", () => {
  const all = TOLD.flatMap((file) => texts(JSON.parse(fs.readFileSync(path.join(ROOT, `kapitel3/content/${file}.json`), "utf8"))));
  assert.equal(createHash("sha256").update(all.join("\n")).digest("hex"), "c95215f3e137a450093c351999a2ce0d0f7655128eb97b80d62b8be92b847029");
});

/** Spielt einen Weg zu Ende. `skip`: Jede Sequenz und jeder Epilog wird übersprungen, sobald es geht. */
function finish(name: string, skip: boolean) {
  const { way } = WAYS.find((w) => w.name === name)!, rt = createRuntime(game.content, { room: game.content.game!.startRoom, spawn: game.content.game!.startSpawn });
  rt.start();
  rest(rt);
  if (way.from) applySavedState(rt, { schemaVersion: 1, inventory: [], ...way.from } as never);
  let ends = 0;
  rt.events.on("gameEnded", () => void ends++);
  for (const step of way.steps!) {
    assert.deepEqual(playStep(rt, step, DEFAULTS), { ok: true }, `${name}: ${JSON.stringify(step)}`);
    for (let i = 0; skip && i < 200 && rt.busy && !rt.state.dialog?.options?.length; i++) { rt.dispatch({ type: "skip" }); rt.tick(1); }
    rest(rt);
  }
  return { ends, flags: [...rt.state.flags].sort(), at: [Math.round(rt.state.player.x), Math.round(rt.state.player.y)] };
}

test("FA-E-86: Jeder Weg am Schluss von Kapitel 3 endet genau einmal, auch übersprungen, und lässt denselben Spielstand zurück", async (t) => {
  for (const end of ["a", "b"]) assert.equal(JSON.stringify(game.content.epilogs.get(`schluss-${end}`)!.def.after).split('"endGame"').length - 1, 1, `schluss-${end}: endGame`);
  for (const { name } of WAYS) await t.test(name, () => {
    const seen = finish(name, false), skipped = finish(name, true);
    assert.equal(seen.ends, 1, "Spielende");
    assert.deepEqual(skipped, seen);
    for (const flag of seen.flags.includes("k3.wahl.a") ? ["a", "a2", "a3"] : ["b", "c", "c2", "c3", "c4", "d", "e", "f", "m"]) assert.ok(seen.flags.includes(`k3.platz.${flag}`), flag);
  });
});
