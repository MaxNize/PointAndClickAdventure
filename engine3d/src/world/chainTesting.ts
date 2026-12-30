// Nur für Tests: spielt das durchgehende Spiel (`gesamt`) Kapitel für Kapitel. Der Endstand kommt auf demselben Weg ins nächste Kapitel wie
// im Spiel: Übergabe, Hülle, Text, Lesen, Anpassen, Beginn.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { collectUses } from "@engine/core/content/references.ts";
import { createRuntime, type Runtime } from "@engine/core/runtime/runtime.ts";
import { toSavedState } from "@engine/core/save/saveState.ts";
import type { SavedState } from "@engine/core/schema/state.ts";
import { DEFAULTS, playStep, settle } from "../../../tools/content/demoPlay.mjs";
import { ROOT } from "../../tools/lib/alias.mjs";
import { gameNamed } from "../../tools/lib/games.mjs";
import { readWays } from "../../tools/lib/ways.mjs";
import { placeOfStart, setBeginning, startsAnew } from "../app/beginning.ts";
import { fitState } from "../app/saving/fit.ts";
import { readRecord } from "../app/saving/record.ts";
import { recordOf } from "../app/saving/testing.ts";
import { nextStart } from "./chapters.ts";
import { loadGame } from "./loadGame.ts";

export type Step = { do: string; option?: string; target?: string; item?: string; piece?: string };
export type FullWay = { name: string; steps: readonly Step[] };
export type End = { name: string; state: SavedState };
export type Rejection = { step: Step; code: string; runtime: Runtime };
export type Played = { runtime: Runtime; errors: string[]; /** Der Schritt, der nicht ging */ rejected?: Rejection };

export const chain = loadGame(gameNamed("gesamt")), chapters = chain.chapters!;
const uses = collectUses(chain.content), read = new Set(uses.flagsRead.map(({ flag }) => flag));
const json = (file: string) => JSON.parse(fs.readFileSync(path.join(ROOT, file), "utf8")) as { steps: Step[] };

/** Der Prolog hat keinen Ordner `wege`. Sein zweites Ende: Wer den Splitter hergibt, statt nur zu reden */
const prologue = (): FullWay[] => { const { steps } = json("hauptspiel/content/walkthrough.json"), last = steps.at(-1)!; return [{ name: "Lösungsweg", steps }, { name: "Splitter geben", steps: [...steps.slice(0, -1), { do: "useItem", item: "splitter", target: last.target! }] }]; };
/** Alle Wege vom Anfang eines Kapitels bis zu seinem Ende. Eine neue Datei zählt von selbst mit. */
export function fullWays(chapter: number): FullWay[] {
  const { id } = chapters[chapter]!;
  if (chapter === 0) return prologue();
  const own = readWays(path.join(ROOT, id, "wege")) as { name: string; way: { from?: unknown; steps: Step[]; expect: { ended?: boolean } } }[];
  return [{ name: "Lösungsweg", steps: json(`${id}/content/walkthrough.json`).steps }, ...own.filter(({ way }) => !way.from && way.expect.ended).map(({ name, way }) => ({ name, steps: way.steps }))];
}

/** Das Spiel mit `from` geladen, noch vor dem ersten Schritt */
export function opened(from: SavedState | undefined, errors: string[]): Runtime {
  const { content } = chain, runtime = createRuntime(content, placeOfStart(content, from ? { saved: from } : {}));
  runtime.events.on("error", (e) => errors.push(`${e.code} ${e.message}`));
  if (from) setBeginning(runtime, { flags: [], items: [], saved: from }, undefined);
  return runtime;
}

/** Beginnt ein Kapitel mit `from` oder ohne ihn das Spiel und wartet auf Ruhe. Der Anfang trägt `opens` (`carryOver`), deshalb läuft `onEnter` des Startraums. */
export function begin(from: SavedState | undefined, errors: string[]): Runtime {
  const runtime = opened(from, errors);
  if (startsAnew(from ? { saved: from, opens: true } : {})) runtime.start();
  if (!settle(runtime, DEFAULTS)) errors.push("Der Startraum kommt nicht zur Ruhe");
  return runtime;
}

/** Spielt die Schritte ab `begin`. `after` sieht jede Ruhestelle, auch die vor dem ersten Schritt. */
export function play(steps: readonly Step[], from: SavedState | undefined, after: (r: Runtime) => void = () => {}): Played {
  const errors: string[] = [], runtime = begin(from, errors);
  after(runtime);
  for (const [i, step] of steps.entries()) {
    const done = playStep(runtime, step, DEFAULTS);
    if (!done.ok) return { runtime, errors, rejected: { step, code: done.error?.code ?? done.message, runtime } };
    if (!settle(runtime, DEFAULTS, steps[i + 1]?.do === "skip")) errors.push(`Schritt ${i + 1} ${JSON.stringify(step)} kommt nicht zur Ruhe`);
    after(runtime);
  }
  return { runtime, errors };
}

/** Der Anfang des nächsten Kapitels, wie ihn das Spiel nach dem Laden sieht */
export function carryOver(end: SavedState): SavedState {
  const next = nextStart(chain.content, chapters, end);
  assert.ok(next?.ok, next && !next.ok ? next.error.message : "kein nächstes Kapitel");
  const record = readRecord(JSON.stringify({ ...recordOf(next.state), game: "gesamt", opens: true }), "gesamt");
  assert.ok(record.ok && record.record.opens);
  const fitted = fitState(chain.content, record.record.state);
  assert.ok(fitted.ok);
  return fitted.state;
}

/** Endstände, die in jedem irgendwo gelesenen Flag und im Inventar gleich sind, laufen gleich weiter. Es bleibt je einer. */
export function distinct(ends: readonly End[]): End[] {
  const seen = new Map<string, End>();
  for (const end of ends) { const key = JSON.stringify([end.state.flags.filter((f) => read.has(f)), end.state.inventory]); if (!seen.has(key)) seen.set(key, end); }
  return [...seen.values()];
}

/** Einziger Fehler ist die Ablehnung selbst, sie meldet sich auch als Ereignis. */
export const onlyRejected = ({ errors, rejected }: Played): boolean => rejected !== undefined && errors.length === 1 && errors[0]!.startsWith(`${rejected.code} `);

/** Wer keinen Splitter mitbringt, kann keinen benutzen. Nur dann darf ein Weg daran scheitern. */
export const lacksSplitter = (played: Played, from: SavedState | undefined): boolean =>
  onlyRejected(played) && played.rejected?.code === "item.not-in-inventory" && played.rejected.step.item === "splitter" && from !== undefined && !from.inventory.some(({ item }) => item === "splitter");

/** Spielt jeden Weg des Kapitels ab jedem Anfang bis zum Ende. Von jedem Anfang aus muss einer gehen, und jeder Weg von einem Anfang aus. */
export function endsOf(chapter: number, starts: readonly End[]): End[] {
  const froms = chapter === 0 ? [{ name: "", state: undefined }] : starts.map(({ name, state }) => ({ name: `${name} > `, state: carryOver(state) })), ways = fullWays(chapter);
  const runs = froms.flatMap(({ name, state }) => ways.map((way) => ({ from: name, way: way.name, state, played: play(way.steps, state) }))), done = runs.filter(({ played, state }) => !lacksSplitter(played, state));
  for (const { from, way, played: { errors, rejected, runtime } } of done) assert.deepEqual([from + way, rejected && [rejected.code, rejected.step], errors, runtime.state.ended], [from + way, undefined, [], true]);
  assert.deepEqual([new Set(done.map(({ from }) => from)).size, new Set(done.map(({ way }) => way)).size], [froms.length, ways.length], "Anfänge und Wege, die einmal bis zum Ende gehen");
  return done.map(({ from, way, played }) => ({ name: from + way, state: toSavedState(played.runtime.state) }));
}
/** Verschiedene Endstände nach allen Kapiteln bis `chapter` */
export const endsUpTo = (chapter: number): End[] => distinct(endsOf(chapter, chapter === 0 ? [] : endsUpTo(chapter - 1)));
