// Laufzeit des Testraums (FA-DEV-17, Architektur: Testraum). Das Setup ist die Wahrheit, die Laufzeit Wegwerfware:
// `restage` übernimmt die Posen ins Setup, ändert es und baut eine neue Laufzeit (Epoche + 1). `update` ändert nur
// Definitionen oder Werkzeug-Einstellungen, dieselbe Laufzeit bekommt den neuen Inhalt (`replaceContent`), ebenso bei
// neuem Grundinhalt (Hot Reload). Die Laufzeit hat keinen Speicher, der Testraum berührt den Spielstand nie.
// Das Setup steht nach jeder Änderung in der URL (`history.replaceState`).
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ContentIndex } from "../../../core/content/load.ts";
import { runLoop, type Clock } from "../../../core/runtime/clock.ts";
import type { RuntimeError } from "../../../core/runtime/events.ts";
import { createRuntime, type Runtime } from "../../../core/runtime/runtime.ts";
import { installTestHandle } from "../../testHandle.ts";
import { deriveContent, type DeriveStep } from "../buehne/derive.ts";
import { STAGE_ID, STAGE_SPAWN } from "../buehne/studio.ts";
import { captureSetup } from "../setup/capture.ts";
import { sameStructure, type SetupChange, type TestraumSetup } from "../setup/setup.ts";
import { encodeSetup } from "../setup/url.ts";

export type StageState = { base: ContentIndex; setup: TestraumSetup; content: ContentIndex; runtime: Runtime; epoch: number };
export type Stage = StageState & { update(change: SetupChange): void; restage(change: SetupChange): void };
export type StageOptions = { steps: readonly DeriveStep[]; clock: Clock; report(error: RuntimeError): void };

function build(base: ContentIndex, setup: TestraumSetup, steps: readonly DeriveStep[], epoch: number): StageState {
  const content = deriveContent(base, setup, steps);
  // Ohne Ladefehler: Die Bühne ist immer gültig. Ohne Speicher: kein localStorage (FA-E-21 bleibt unberührt).
  return { base, setup, content, runtime: createRuntime(content, { room: STAGE_ID, spawn: STAGE_SPAWN }, []), epoch };
}

/** Jede Laufzeit startet genau einmal, auch wenn StrictMode oder Fast Refresh die Effekte wiederholen. */
const started = new WeakSet<Runtime>();

/** Verbindet die Laufzeit mit Uhr, Fehlermeldungen und DEV-Testzugang, solange sie die aktuelle ist. */
function useRunningRuntime(runtime: Runtime, options: { current: StageOptions }) {
  // Im Layout-Effekt, damit `window.__engine` im selben Commit wechselt wie die Bühne (`data-epoch`).
  useLayoutEffect(() => {
    const offErrors = runtime.events.on("error", (e) => e.code !== "command.busy" && options.current.report(e));
    const stop = runLoop(runtime, options.current.clock);
    if (!started.has(runtime)) {
      started.add(runtime);
      runtime.start();
    }
    const uninstall = installTestHandle(runtime, { record: false });
    return () => {
      stop();
      offErrors();
      uninstall();
    };
  }, [runtime, options]);
}

export function useStage(base: ContentIndex, initial: () => TestraumSetup, options: StageOptions): Stage {
  const latest = useRef(options);
  latest.current = options;
  const baseRef = useRef(base);
  baseRef.current = base;
  const [state, setState] = useState(() => build(base, initial(), options.steps, 0));

  const restage = useCallback((change: SetupChange) => {
    setState((s) => build(baseRef.current, change(captureSetup(s.setup, s.runtime.state)), latest.current.steps, s.epoch + 1));
  }, []);
  const update = useCallback((change: SetupChange) => {
    setState((s) => {
      const next = change(s.setup);
      if (!sameStructure(s.setup, next)) return build(baseRef.current, change(captureSetup(s.setup, s.runtime.state)), latest.current.steps, s.epoch + 1);
      return { ...s, base: baseRef.current, setup: next, content: deriveContent(baseRef.current, next, latest.current.steps) };
    });
  }, []);

  // Neuer Grundinhalt (Hot Reload, FA-DEV-08): neu ableiten, die Laufzeit bleibt.
  useLayoutEffect(() => {
    setState((s) => (s.base === base ? s : { ...s, base, content: deriveContent(base, s.setup, latest.current.steps) }));
  }, [base]);
  const { runtime, content, setup } = state;
  useLayoutEffect(() => runtime.replaceContent(content), [runtime, content]);
  useRunningRuntime(runtime, latest);
  useEffect(() => history.replaceState(history.state, "", `?${encodeSetup(setup)}`), [setup]);

  return { ...state, update, restage };
}
