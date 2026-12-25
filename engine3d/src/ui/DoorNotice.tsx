// Ein Satz unten im Bild, wenn der Raum hinter einer Tür noch nicht steht (src/app/rooms.ts, `notice`).
import { useSyncExternalStore } from "react";
import type { Game } from "../app/game.ts";

export function DoorNotice({ game }: { game: Game }) {
  const shown = useSyncExternalStore(game.onFrame, () => game.warmup.notice);
  return <p className="door-notice" role="status" data-testid="door-notice">{shown ? "Einen Moment, dahinter wird noch aufgebaut." : ""}</p>;
}
