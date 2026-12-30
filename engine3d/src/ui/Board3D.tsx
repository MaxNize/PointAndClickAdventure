// Brett in 3D (FA-E-62): Liegt es als echte Dinge im Raum (`boards` in szenen.json), zeigt es die Regie, sonst die Papierstreifen der Engine.
import { useCallback, useSyncExternalStore } from "react";
import type { Runtime } from "@engine/core/runtime/runtime.ts";
import { Board, type Spots } from "@engine/render/Board/index.ts";
import { isOnTable } from "../features/director/boards/onTable.ts";

export function Board3D({ runtime, spots }: { runtime: Runtime; spots: Spots }) {
  const subscribe = useCallback((onChange: () => void) => {
    const offs = (["boardOpened", "boardClosed"] as const).map((type) => runtime.events.on(type, onChange));
    return () => offs.forEach((off) => off());
  }, [runtime]);
  const open = useSyncExternalStore(subscribe, () => runtime.state.board?.board);
  return open !== undefined && isOnTable(open) ? null : <Board runtime={runtime} spots={spots} />;
}
