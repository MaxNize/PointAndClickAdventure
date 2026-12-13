// DEV-Start über URL-Parameter (Autoren-Workflow: Werkzeuge). Nur im Entwicklungs-Build, dynamisch geladen aus
// render/useRuntime.ts nach `runtime.start()`. `?cutscene=<id>&step=<n>` spielt eine Zwischensequenz ab Schritt n
// (FA-DEV-14), `?dialog=<id>&node=<knoten>` startet einen Dialog am Knoten (FA-DEV-13). Läuft noch `onEnter` des
// Startraums, kommt der Start danach dran (Warteschlange des Kerns).
// Fehler zeigt das DEV-Overlay mit Code und den Parametern als Datei (`urlStartErrors`).
import type { RuntimeError } from "../core/runtime/events.ts";
import type { Runtime } from "../core/runtime/runtime.ts";
import type { ContentError } from "../core/schema/index.ts";

/** Ein Start aus der URL, z. B. `{ kind: "cutscene", cutscene: "test-sequenz", step: 2 }`. */
export type UrlStart = { kind: "cutscene"; cutscene: string; step: number } | { kind: "dialog"; dialog: string; node?: string };

export type ParsedUrlStart = { starts: UrlStart[]; errors: RuntimeError[] };

/**
 * Liest die Startparameter aus `search` (z. B. `location.search`). Ohne `step` beginnt die Sequenz bei Schritt 0, ohne
 * `node` der Dialog am Startknoten. Stehen beide in der URL, kommt erst die Sequenz, dann der Dialog.
 */
export function parseUrlStart(search: string): ParsedUrlStart {
  const params = new URLSearchParams(search);
  const result: ParsedUrlStart = { starts: [], errors: [] };
  const cutscene = params.get("cutscene");
  if (cutscene !== null) {
    const raw = params.get("step") ?? "";
    if (raw === "" || /^\d+$/.test(raw)) result.starts.push({ kind: "cutscene", cutscene, step: Number(raw) });
    else result.errors.push({ code: "cutscene.step-invalid", message: `URL-Parameter step=„${raw}“ ist keine ganze Zahl ab 0` });
  }
  const dialog = params.get("dialog");
  const node = params.get("node") || undefined;
  if (dialog !== null) result.starts.push(node ? { kind: "dialog", dialog, node } : { kind: "dialog", dialog });
  return result;
}

const begin = (runtime: Runtime, start: UrlStart) =>
  start.kind === "cutscene" ? runtime.startCutsceneAt(start.cutscene, start.step) : runtime.startDialogAt(start.dialog, start.node);

let shown: readonly ContentError[] = [];
const listeners = new Set<() => void>();

/** Fehler der URL-Starts für das DEV-Overlay, z. B. über `useSyncExternalStore`. */
export const urlStartErrors = {
  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => void listeners.delete(listener);
  },
  getSnapshot: (): readonly ContentError[] => shown,
};

function report(errors: readonly RuntimeError[], search: string): void {
  if (errors.length === 0) return;
  shown = [...shown, ...errors.map((e) => ({ code: e.code, file: search, message: e.message }))];
  for (const listener of listeners) listener();
}

const started = new WeakSet<Runtime>();

/** Startet, was `search` verlangt, einmal je Laufzeit (React StrictMode und Fast Refresh rufen öfter). */
export function startFromUrl(runtime: Runtime, search: string): void {
  if (started.has(runtime)) return;
  started.add(runtime);
  const { starts, errors } = parseUrlStart(search);
  for (const error of errors) runtime.events.emit("error", error); // wie Fehler des Kerns
  const failed = [...errors];
  for (const start of starts) {
    const result = begin(runtime, start);
    if (!result.ok) failed.push(result.error);
  }
  report(failed, search);
}
