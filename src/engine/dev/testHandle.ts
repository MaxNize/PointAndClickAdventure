// DEV-Testzugang `window.__engine` (FA-E-07, Engine-Konzept: DEV-Testzugang). Nur im Entwicklungs-Build, dynamisch
// geladen aus render/useRuntime.ts. E2E-Tests und Werkzeuge lesen den Zustand und schicken Befehle wie die Darstellung.
// Neue Funktionen (z. B. `setFlag`, FA-E-23) kommen in `EngineTestHandle` und `installTestHandle` dazu. Der Testraum
// (FA-DEV-17) hängt ihn ohne Rekorder an: Seine Laufzeit spielt kein Spiel, ein Lösungsweg daraus wäre wertlos.
import { parseEffects } from "../core/effects/runner.ts";
import type { CommandResult } from "../core/runtime/commands.ts";
import type { RuntimeError } from "../core/runtime/events.ts";
import type { Runtime } from "../core/runtime/runtime.ts";
import { snapshotState, type StateSnapshot } from "../core/runtime/state.ts";
import { recordWalkthrough, type Recording } from "../core/walkthrough/recorder.ts";
import { atRest } from "../core/walkthrough/steps.ts";

export type EngineTestHandle = {
  /**
   * Prüft eine Effektliste und führt sie aus wie eine Aktion im Spiel (FA-E-17), z. B.
   * `[{ type: "if", cond: { flag: "tuer-offen" }, then: [{ type: "addItem", item: "schluessel" }] }]`.
   * Liefert und meldet `effect.invalid`, wenn die Liste das Schema verletzt. Fehler beim Ausführen kommen als `error`.
   */
  runEffects(effects: unknown): CommandResult;
  /** Zustand als JSON-Kopie: Raum, Spielfigur (Position, Blickrichtung, Weg), Flags sortiert, Inventar. */
  getState(): StateSnapshot;
  /** Befehl wie aus der Darstellung, z. B. `{ type: "walkTo", point: [1500, 800] }` oder `{ type: "skip" }` (FA-E-18). */
  dispatch(command: unknown): CommandResult;
  /** Lässt einen Akteur `durationMs` lang sprechen, ohne Text, z. B. `speak("player", 2000)` (FA-E-12). Sprechtext: `say` (FA-E-18). */
  speak(actor: string, durationMs: number): void;
  /** Setzt (`on`, Vorgabe) oder löscht ein Flag, z. B. `setFlag("kiste-offen")` (FA-E-23). */
  setFlag(flag: string, on?: boolean): void;
  /** true nach dem Effekt `endGame` (FA-E-22). Steht bewusst nicht in `getState()`, wie im Spielstand. */
  ended(): boolean;
  /** Speichert wie der Knopf „Speichern“ (`dispatch({ type: "save" })`, FA-E-21): im Ruhezustand `{ ok: true }`, sonst `save.busy`. */
  save(): CommandResult;
  /** Lädt wie der Knopf „Laden“ (`dispatch({ type: "load" })`, NF-V-03): im Ruhezustand mit gültigem Spielstand `{ ok: true }`. */
  load(): CommandResult;
  /** Alle Ereignisse `error` seit dem Anhängen des Testzugangs, als Kopie, z. B. um `game.ended` zu zählen (FA-E-22). */
  errors(): RuntimeError[];
  /**
   * Lösungsweg seit dem Spielstart (FA-DEV-11): `walkthrough` wie in walkthrough.json, `state` wie `getState()`, dazu
   * `atRest` und `untracked` (Änderungen am Rekorder vorbei, z. B. `setFlag` hier im Testzugang).
   */
  getRecording(): Recording;
};

declare global {
  interface Window {
    __engine?: EngineTestHandle;
  }
}

/** `record: false` (Testraum, FA-DEV-17): ohne Rekorder. `getRecording()` liefert dann keine Schritte und nennt das in `untracked`. */
export type TestHandleOptions = { record?: boolean };

/** Ersatz für den Rekorder, wenn keiner läuft: kein Schritt, der Lösungsweg gilt deshalb nie als vollständig. */
const noRecording = (runtime: Runtime): Recording => ({
  walkthrough: { schemaVersion: 1, steps: [] },
  state: snapshotState(runtime.state),
  atRest: atRest(runtime) && runtime.state.player.path.length === 0,
  untracked: ["Rekorder aus"],
});

/** Setzt `window.__engine`. Die Rückgabe entfernt ihn wieder, falls er noch zu dieser Laufzeit gehört. */
export function installTestHandle(runtime: Runtime, options: TestHandleOptions = {}): () => void {
  const errors: RuntimeError[] = [];
  // Einmal je Laufzeit, auch wenn Fast Refresh den Zugang neu anhängt. Ab hier laufen Befehle über den Rekorder.
  const recorder = options.record === false ? undefined : recordWalkthrough(runtime);
  const offErrors = runtime.events.on("error", (e) => errors.push(e));
  const handle: EngineTestHandle = {
    runEffects: (effects) => {
      const parsed = parseEffects(effects);
      if (!parsed.ok) {
        runtime.events.emit("error", parsed.error); // wie bei dispatch
        return parsed;
      }
      runtime.runEffects(parsed.effects);
      return { ok: true };
    },
    getState: () => snapshotState(runtime.state),
    dispatch: (command) => runtime.dispatch(command),
    speak: (actor, durationMs) => runtime.speak(actor, durationMs),
    setFlag: (flag, on) => runtime.setFlag(flag, on),
    ended: () => runtime.state.ended,
    save: () => runtime.dispatch({ type: "save" }),
    load: () => runtime.dispatch({ type: "load" }),
    errors: () => errors.map((e) => ({ ...e })),
    getRecording: () => recorder?.recording() ?? noRecording(runtime),
  };
  window.__engine = handle;
  return () => {
    offErrors();
    if (window.__engine === handle) delete window.__engine;
  };
}
