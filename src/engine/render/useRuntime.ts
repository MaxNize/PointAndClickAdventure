// Laufzeit für die Darstellung (FA-E-07, Engine-Konzept: Zeitmodell). Legt die Laufzeit für den Startraum an,
// ruft je Frame `tick` (requestAnimationFrame) und hängt im Entwicklungs-Build den DEV-Testzugang `window.__engine` an.
import { useEffect, useMemo } from "react";
import { rafClock } from "../adapters/rafClock.ts";
import type { ContentIndex } from "../core/content/load.ts";
import { runLoop } from "../core/runtime/clock.ts";
import { createRuntime, type Runtime } from "../core/runtime/runtime.ts";

/** `undefined`, wenn game.json oder der Startraum fehlt. Das meldet die Fehlerliste. */
export function useRuntime(content: ContentIndex): Runtime | undefined {
  const game = content.game;
  const runtime = useMemo(
    () => (game && content.rooms.has(game.startRoom) ? createRuntime(content, { room: game.startRoom, spawn: game.startSpawn }) : undefined),
    [content, game],
  );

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
