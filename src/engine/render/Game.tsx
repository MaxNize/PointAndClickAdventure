// Einstieg der Darstellung: lädt alle Inhalte und zeigt den aktuellen Raum der Laufzeit, anfangs den Startraum aus
// game.json mit der Spielfigur am Startspawn (FA-E-01, FA-E-03), nach einem Raumwechsel den Zielraum (FA-E-16).
// Fehler zeigt ContentErrors, im Entwicklungs-Build als Overlay (FA-DEV-07).
import { useMemo } from "react";
import { browserContentFiles } from "../adapters/browserContent.ts";
import { validateContent } from "../core/content/validate.ts";
import { ContentErrors } from "./ContentErrors.tsx";
import { buildRoomScene, resolveShownRoom, useRoomEntry } from "./current-room/currentRoom.ts";
import { ErrorRoom } from "./ErrorRoom.tsx";
import { RoomView } from "./RoomView.tsx";
import { DevRoomOverlay } from "./DevRoomOverlay.tsx";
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
      <ContentErrors errors={[...loadErrors, ...(scene?.errors ?? [])]} />
    </main>
  );
}
