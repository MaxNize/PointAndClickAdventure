// Einstieg der Darstellung: lädt alle Inhalte und zeigt den Startraum aus game.json mit der Spielfigur am Startspawn
// (FA-E-01, FA-E-03). Fehler zeigt ContentErrors, im Entwicklungs-Build als Overlay (FA-DEV-07).
import { useMemo } from "react";
import { browserContentFiles } from "../adapters/browserContent.ts";
import { validateContent } from "../core/content/validate.ts";
import { sceneActors } from "../core/scene/actors.ts";
import { initialState } from "../core/state/conditions.ts";
import { ContentErrors } from "./ContentErrors.tsx";
import { RoomView } from "./RoomView.tsx";
import { buildRoomSvg } from "./roomSvg.ts";
import { useRuntime } from "./useRuntime.ts";
import "./game.css";

const files = browserContentFiles();
const { content, errors: validateErrors } = validateContent(files.files);
const loadErrors = [...files.errors, ...validateErrors];

export function Game() {
  const game = content.game;
  const runtime = useRuntime(content);
  const start = game ? content.rooms.get(game.startRoom) : undefined;
  const scene = useMemo(() => {
    if (!game || !start) return undefined;
    const { actors, errors } = sceneActors(content, game.startRoom, game.startSpawn, initialState());
    const room = buildRoomSvg(start, content, actors);
    return { room, errors: [...errors, ...room.errors] };
  }, [game, start]);
  return (
    <main className="game" data-testid="game">
      {scene ? <RoomView room={scene.room} runtime={runtime} /> : <p className="no-room">Kein Startraum. Details in der Fehlerliste.</p>}
      <ContentErrors errors={[...loadErrors, ...(scene?.errors ?? [])]} />
    </main>
  );
}
