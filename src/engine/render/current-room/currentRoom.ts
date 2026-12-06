// Aktueller Raum für die Darstellung (FA-E-16 Raumwechsel, NF-V-04 Fehlerraum). Game.tsx zeigt den Raum, in dem die
// Laufzeit gerade ist, und baut ihn bei jedem `roomEntered` neu auf, auch beim Wechsel in denselben Raum. RoomView löst
// dabei das alte Binden (Eingabe, Bewegung, Raumteile) und stoppt die Animationen. Der neue Raum übernimmt den Stand
// der Laufzeit.
import { useCallback, useRef, useSyncExternalStore } from "react";
import type { ContentIndex, RoomEntry } from "../../core/content/load.ts";
import { resolveRoom, resolveStartRoom, type RoomResult } from "../../core/content/resolveRoom.ts";
import type { Runtime } from "../../core/runtime/runtime.ts";
import { sceneActors } from "../../core/scene/actors.ts";
import type { ContentError } from "../../core/schema/index.ts";
import { buildRoomSvg, type BuiltRoom } from "../roomSvg.ts";

const none = () => {};

/**
 * Schlüssel des Raumbetretens: Raum-ID und Zähler der `roomEntered`-Meldungen seit dem Anmelden. Wechselt bei jedem
 * Raumwechsel, auch wenn eine Effektliste hin und wieder zurück wechselt. Ohne Laufzeit `undefined`.
 */
export function useRoomEntry(runtime: Runtime | undefined): string | undefined {
  const entries = useRef(0);
  const subscribe = useCallback(
    (notify: () => void) =>
      runtime?.events.on("roomEntered", () => {
        entries.current += 1;
        notify();
      }) ?? none,
    [runtime],
  );
  return useSyncExternalStore(subscribe, () => runtime && `${runtime.state.room}#${entries.current}`);
}

/**
 * Raum zum Anzeigen: der aktuelle Raum der Laufzeit, ohne Laufzeit oder ohne gültige game.json der Startraum. Ist er
 * ungültig oder fehlt er, kommt sein Fehler für den Fehlerraum (NF-V-04), auch nach Raumwechsel und Hot Reload (FA-DEV-08).
 */
export function resolveShownRoom(content: ContentIndex, errors: readonly ContentError[], runtime: Runtime | undefined): RoomResult {
  return runtime && content.game ? resolveRoom(content, errors, runtime.state.room) : resolveStartRoom(content, errors);
}

export type RoomScene = { room: BuiltRoom; errors: ContentError[] };

/**
 * Baut den Raum nach dem Zustand der Laufzeit: Spielfigur an ihrer Pose (nach einem Raumwechsel der Spawn),
 * Figuren und Gegenstände nach `visibleIf` mit den aktuellen Flags und dem Inventar.
 */
export function buildRoomScene(content: ContentIndex, entry: RoomEntry, runtime: Runtime): RoomScene {
  const { actors, errors } = sceneActors(content, entry.def.id, runtime.state.player, runtime.state);
  const room = buildRoomSvg(entry, content, actors);
  return { room, errors: [...errors, ...room.errors] };
}
