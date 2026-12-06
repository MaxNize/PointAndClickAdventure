// Ob das Spiel beendet ist (FA-E-22). Liest `runtime.state.ended` bei jedem Rendern und hört auf `gameEnded`. So
// bleibt der Endbildschirm auch nach Fast Refresh oder erneutem Einhängen stehen, ohne das Ereignis erneut zu brauchen.
import { useCallback, useSyncExternalStore } from "react";
import type { Runtime } from "../../core/runtime/runtime.ts";

const nothing = () => {};

export function useGameEnded(runtime: Runtime | undefined): boolean {
  const subscribe = useCallback((notify: () => void) => runtime?.events.on("gameEnded", notify) ?? nothing, [runtime]);
  return useSyncExternalStore(subscribe, () => runtime?.state.ended ?? false);
}
