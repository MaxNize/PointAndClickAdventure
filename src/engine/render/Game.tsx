// Einstieg der Darstellung: lädt alle Inhalte und zeigt den Startraum aus game.json mit der Spielfigur am Startspawn
// (FA-E-01, FA-E-03). Fehler zeigt ContentErrors, im Entwicklungs-Build als Overlay (FA-DEV-07).
import { useMemo } from "react";
import { browserContentFiles } from "../adapters/browserContent.ts";
import { resolveStartRoom } from "../core/content/resolveRoom.ts";
import { validateContent } from "../core/content/validate.ts";
import { sceneActors } from "../core/scene/actors.ts";
import { initialState } from "../core/state/conditions.ts";
import { ContentErrors } from "./ContentErrors.tsx";
import { EndScreen } from "./EndScreen/index.ts";
import { ErrorRoom } from "./ErrorRoom.tsx";
import { Inventory } from "./Inventory/index.ts";
import { RoomView } from "./RoomView.tsx";
import { buildRoomSvg } from "./roomSvg.ts";
import { DevRoomOverlay } from "./DevRoomOverlay.tsx";
import { DialogChoices } from "./DialogChoices/index.ts";
import { SpeechBubble } from "./SpeechBubble/index.ts";
import { useRuntime } from "./useRuntime.ts";
import "./game.css";

const files = browserContentFiles();
const { content, errors: validateErrors } = validateContent(files.files);
const loadErrors = [...files.errors, ...validateErrors];

export function Game() {
  const game = content.game;
  const entered = resolveStartRoom(content, loadErrors);
  const start = entered.ok ? entered.room : undefined;
  const runtime = useRuntime(content, loadErrors);
  const scene = useMemo(() => {
    if (!game || !start) return undefined;
    const { actors, errors } = sceneActors(content, game.startRoom, game.startSpawn, initialState());
    const room = buildRoomSvg(start, content, actors);
    return { room, errors: [...errors, ...room.errors] };
  }, [game, start]);
  return (
    <main className="game" data-testid="game">
      {start && <DevRoomOverlay room={start} />}
      {entered.ok ? scene && <RoomView room={scene.room} runtime={runtime} /> : <ErrorRoom error={entered.error} />}
      <Inventory runtime={runtime} content={content} />
      {entered.ok && scene && runtime && <SpeechBubble room={scene.room.element} runtime={runtime} content={content} />}
      <DialogChoices runtime={runtime} />
      <EndScreen runtime={runtime} content={content} />
      <ContentErrors errors={[...loadErrors, ...(scene?.errors ?? [])]} />
    </main>
  );
}
