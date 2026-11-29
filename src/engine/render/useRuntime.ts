// Laufzeit für die Darstellung (FA-E-07, Engine-Konzept: Zeitmodell). Legt die Laufzeit für den Startraum an,
// ruft je Frame `tick` (requestAnimationFrame) und hängt im Entwicklungs-Build den DEV-Testzugang `window.__engine` an.
import { useEffect, useMemo } from "react";
import { rafClock } from "../adapters/rafClock.ts";
import type { ContentIndex } from "../core/content/load.ts";
import { resolveStartRoom } from "../core/content/resolveRoom.ts";
import { runLoop } from "../core/runtime/clock.ts";
import { createRuntime, type Runtime } from "../core/runtime/runtime.ts";
import type { ContentError } from "../core/schema/index.ts";

/**
 * `undefined`, wenn sich der Startraum nicht betreten lässt (`resolveStartRoom`, NF-V-04). Dann zeigt die Darstellung
 * den Fehlerraum. `errors` sind die Fehler beim Laden der Inhalte.
 */
export function useRuntime(content: ContentIndex, errors: readonly ContentError[]): Runtime | undefined {
  const runtime = useMemo(() => {
    const game = content.game;
    if (!game || !resolveStartRoom(content, errors).ok) return undefined;
    return createRuntime(content, { room: game.startRoom, spawn: game.startSpawn });
  }, [content, errors]);

  useEffect(() => {
    if (!runtime) return;
    const stop = runLoop(runtime, rafClock);
    runtime.start();
    let cancelled = false;
    let uninstall: (() => void) | undefined;
    // Nur im Entwicklungs-Build. Vite entfernt den Zweig und den Chunk im Produktions-Build (FA-DEV-06).
    if (import.meta.env.DEV)
      void import("../dev/testHandle.ts").then((m) => {
        if (!cancelled) uninstall = m.installTestHandle(runtime);
      });
    return () => {
      cancelled = true;
      stop();
      uninstall?.();
    };
  }, [runtime]);

  return runtime;
}
