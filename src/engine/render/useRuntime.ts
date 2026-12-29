// Laufzeit für die Darstellung (FA-E-07, Engine-Konzept: Zeitmodell). Legt die Laufzeit für den Startraum an,
// ruft je Frame `tick` (requestAnimationFrame), gibt ihr localStorage als Speicherplatz (FA-E-21), hängt im
// Entwicklungs-Build den DEV-Testzugang `window.__engine` an und startet, was URL-Parameter verlangen (dev/urlStart.ts).
// Hot Reload (FA-DEV-08): Eine Änderung unter content/ führt Game.tsx per Fast Refresh neu aus und liefert neuen
// Inhalt. Die Laufzeit liegt in einem Ref, das den Refresh überlebt, und bekommt nur die neuen Definitionen.
import { useEffect, useLayoutEffect, useRef } from "react";
import { localStorageSave } from "../adapters/localStorageSave.ts";
import { rafClock } from "../adapters/rafClock.ts";
import type { ContentIndex } from "../core/content/load.ts";
import { resolveStartRoom } from "../core/content/resolveRoom.ts";
import { runLoop } from "../core/runtime/clock.ts";
import { createRuntime, type Runtime } from "../core/runtime/runtime.ts";
import type { ContentError } from "../core/schema/index.ts";
import { pacedClock, paceOf } from "./Timing/pace.ts";

function startRuntime(content: ContentIndex, errors: readonly ContentError[]): Runtime | undefined {
  const game = content.game;
  if (!game || !resolveStartRoom(content, errors).ok) return undefined;
  // Spielstand in localStorage (FA-E-21).
  return createRuntime(content, { room: game.startRoom, spawn: game.startSpawn }, errors, localStorageSave());
}

/**
 * `undefined`, solange sich der Startraum noch nie betreten ließ (`resolveStartRoom`, NF-V-04). Dann zeigt die
 * Darstellung den Fehlerraum. Einmal angelegt, bleibt die Laufzeit samt Zustand, auch wenn neuer Inhalt ungültig ist.
 * `errors` sind die Fehler beim Laden der Inhalte.
 */
export function useRuntime(content: ContentIndex, errors: readonly ContentError[]): Runtime | undefined {
  const ref = useRef<Runtime | undefined>(undefined);
  ref.current ??= startRuntime(content, errors);
  const runtime = ref.current;
  const started = useRef<Runtime | undefined>(undefined);

  // Mit den Ladefehlern, damit der Raumwechsel ungültige Räume erkennt (FA-E-16).
  useLayoutEffect(() => runtime?.replaceContent(content, errors), [runtime, content, errors]);

  useEffect(() => {
    if (!runtime) return;
    const stop = runLoop(runtime, pacedClock(paceOf(runtime), rafClock));
    // Fast Refresh führt Effekte erneut aus. `roomEntered` gilt aber nur einmal je Laufzeit, nicht je Speichern.
    if (started.current !== runtime) runtime.start();
    started.current = runtime;
    let cancelled = false;
    let uninstall: (() => void) | undefined;
    // Nur im Entwicklungs-Build. Vite entfernt den Zweig und den Chunk im Produktions-Build (FA-DEV-06).
    if (import.meta.env.DEV)
      void import("../dev/testHandle.ts").then((m) => {
        if (!cancelled) uninstall = m.installTestHandle(runtime);
      });
    // DEV-Start über URL-Parameter wie `?cutscene=<id>&step=<n>` (FA-DEV-14), nach `start`, einmal je Laufzeit.
    if (import.meta.env.DEV) void import("../dev/urlStart.ts").then((m) => cancelled || m.startFromUrl(runtime, location.search));
    return () => {
      cancelled = true;
      stop();
      uninstall?.();
    };
  }, [runtime]);

  return runtime;
}
