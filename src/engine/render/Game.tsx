// Einstieg der Darstellung: lädt alle Inhalte und zeigt den aktuellen Raum der Laufzeit, anfangs den Startraum aus
// game.json mit der Spielfigur am Startspawn (FA-E-01, FA-E-03), nach einem Raumwechsel den Zielraum (FA-E-16).
// Fehler zeigt ContentErrors, im Entwicklungs-Build als Overlay (FA-DEV-07).
import { useMemo } from "react";
import { browserContentFiles } from "../adapters/browserContent.ts";
import { validateContent } from "../core/content/validate.ts";
import { ContentErrors } from "./ContentErrors.tsx";
import { buildRoomScene, resolveShownRoom, useRoomEntry } from "./current-room/currentRoom.ts";
import { EndScreen } from "./EndScreen/index.ts";
import { ErrorRoom } from "./ErrorRoom.tsx";
import { ItemActions } from "./ItemActions/index.ts";
import { Board, roomSpots } from "./Board/index.ts";
import { paceOf, Timing } from "./Timing/index.ts";
import { RoomView } from "./RoomView.tsx";
import { SaveControls } from "./SaveControls/index.ts";
import { DevRecorder } from "./DevRecorder.tsx";
import { DevRoomOverlay } from "./DevRoomOverlay.tsx";
import { DialogChoices } from "./DialogChoices/index.ts";
import { Epilog } from "./Epilog/index.ts";
import { ReadingBook } from "./ReadingBook/index.ts";
import { RecipeBook } from "./RecipeBook/index.ts";
import { SpeechBubble } from "./SpeechBubble/index.ts";
import { useRuntime } from "./useRuntime.ts";
import "./game.css";

const files = browserContentFiles();
const { content, errors: validateErrors } = validateContent(files.files);
const loadErrors = [...files.errors, ...validateErrors];

export function Game() {
  const runtime = useRuntime(content, loadErrors);
  const roomEntry = useRoomEntry(runtime);
  const entered = resolveShownRoom(content, loadErrors, runtime);
  const shown = entered.ok ? entered.room : undefined;
  // Neu aufgebaut bei jedem Raumwechsel (FA-E-16) und neuem Inhalt (Hot Reload), nicht bei jeder Zustandsänderung.
  const scene = useMemo(
    () => (shown && runtime ? buildRoomScene(content, shown, runtime) : undefined),
    [shown, runtime, roomEntry],
  );
  return (
    <main className="game" data-testid="game">
      {shown && <DevRoomOverlay room={shown} />}
      {entered.ok ? scene && <RoomView room={scene.room} runtime={runtime} /> : <ErrorRoom error={entered.error} />}
      <ItemActions runtime={runtime} content={content} />
      {entered.ok && scene && runtime && <SpeechBubble room={scene.room.element} runtime={runtime} content={content} />}
      <DialogChoices runtime={runtime} />
      <RecipeBook runtime={runtime} />
      <ReadingBook runtime={runtime} />
      <Board runtime={runtime} spots={roomSpots} />
      <Epilog runtime={runtime} whole />
      <Timing runtime={runtime} after={(stamp) => runtime && paceOf(runtime).after(stamp)} />
      <SaveControls runtime={runtime} />
      <EndScreen runtime={runtime} content={content} />
      <DevRecorder runtime={runtime} />
      <ContentErrors errors={[...loadErrors, ...(scene?.errors ?? [])]} />
    </main>
  );
}
