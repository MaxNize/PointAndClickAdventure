// Nur für Tests: Speichern und Fortsetzen an einer Ruhestelle, ohne Browser. Der Stand geht durch dieselben Schritte wie im Spiel: Hülle,
// Text, Lesen, Anpassen, Beginn.
import type { ContentIndex } from "@engine/core/content/load.ts";
import { createRuntime, type Runtime } from "@engine/core/runtime/runtime.ts";
import { snapshotState } from "@engine/core/runtime/state.ts";
import { atRest } from "@engine/core/save/saveState.ts";
import type { SavedState } from "@engine/core/schema/state.ts";
import { DEFAULTS, playStep, settle } from "../../../tools/content/demoPlay.mjs";
import { placeOfStart, setBeginning } from "../app/beginning.ts";
import { fitState } from "../app/saving/fit.ts";
import { readRecord } from "../app/saving/record.ts";
import { recordOf } from "../app/saving/testing.ts";
import type { Layer } from "./layer.ts";

export type Step = { do: string };

export const resting = (r: Runtime) => !r.state.ended && atRest(r.busy, r.state, r.approaching);

/** Der fortgesetzte Lauf, sonst der Code des Fehlers */
export function resume(content: ContentIndex, layer: Layer | undefined, state: SavedState): Runtime | string {
  const read = readRecord(JSON.stringify(recordOf(state)), "demo");
  if (!read.ok) return read.error.code;
  const fitted = fitState(content, read.record.state);
  if (!fitted.ok) return fitted.error.code;
  if (JSON.stringify(fitted.state) !== JSON.stringify(state)) return "angepasst, obwohl der Inhalt derselbe ist";
  const saved = fitted.state, runtime = createRuntime(content, placeOfStart(content, { saved }));
  setBeginning(runtime, { flags: [], items: [], saved }, layer);
  return runtime;
}

/** Stand ohne die Zehntel einer Sanduhr: Laden schenkt das angebrochene (FA-E-65), danach können die zwei Spiele um eines auseinanderliegen */
const stateOf = ({ state }: Runtime) => { const saved = snapshotState(state); return JSON.stringify({ ...saved, flags: saved.flags.filter((f) => !/^clock\..+\.\d+$/.test(f)) }); };

/** Ein Schritt im laufenden Spiel und im fortgesetzten. Danach müssen beide gleich sein. */
export function step(live: Runtime, twin: Runtime | undefined, steps: readonly Step[], i: number): string | undefined {
  const fast = steps[i + 1]?.do === "skip";
  const run = (r: Runtime) => { const { ok } = playStep(r, steps[i], DEFAULTS); settle(r, DEFAULTS, fast); return ok; };
  if (!run(live)) return "Schritt abgelehnt";
  if (!twin) return undefined;
  return run(twin) && stateOf(twin) === stateOf(live) ? undefined : "nach dem Schritt ein anderer Zustand";
}
