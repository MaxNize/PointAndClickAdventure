// Einstieg der Darstellung: lädt alle Inhalte und zeigt den Startraum aus game.json mit der Spielfigur am Startspawn
// (FA-E-01, FA-E-03).
import { useMemo } from "react";
import { browserContentFiles } from "../adapters/browserContent.ts";
import { resolveStartRoom } from "../core/content/resolveRoom.ts";
import { validateContent } from "../core/content/validate.ts";
import { sceneActors } from "../core/scene/actors.ts";
import { initialState } from "../core/state/conditions.ts";
import { ErrorList } from "./ErrorList.tsx";
import { ErrorRoom } from "./ErrorRoom.tsx";
import { RoomView } from "./RoomView.tsx";
import { buildRoomSvg } from "./roomSvg.ts";
import "./game.css";

const { content, errors: loadErrors } = validateContent(browserContentFiles());

export function Game() {
  const game = content.game;
  const entered = resolveStartRoom(content, loadErrors);
  const start = entered.ok ? entered.room : undefined;
  const scene = useMemo(() => {
    if (!game || !start) return undefined;
    const { actors, errors } = sceneActors(content, game.startRoom, game.startSpawn, initialState());
    const room = buildRoomSvg(start, content, actors);
    return { room, errors: [...errors, ...room.errors] };
  }, [game, start]);
  return (
    <main className="game" data-testid="game">
      {entered.ok ? scene && <RoomView room={scene.room} /> : <ErrorRoom error={entered.error} />}
      <ErrorList errors={[...loadErrors, ...(scene?.errors ?? [])]} />
    </main>
  );
}
