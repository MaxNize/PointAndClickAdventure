// Laufzeit des Kerns (FA-E-07, Engine-Konzept: Zeitmodell, Befehle und Ereignisse). Besitzt Zustand und Zeit:
// `dispatch` nimmt Befehle an, `tick` lässt die Zeit laufen, Änderungen kommen über den Event-Bus.
import type { ContentIndex } from "../content/load.ts";
import { runCommand, type CommandResult } from "./commands.ts";
import { createEventBus, type EngineEvents, type EventBus } from "./events.ts";
import { advance } from "./movement.ts";
import { initialGameState, type GameState } from "./state.ts";

/** Schlüssel der Spielfigur in Ereignissen, wie `data-actor` in der Darstellung. */
export const PLAYER = "player";

export type Runtime = {
  /** Lesen ja, ändern nur über `dispatch` und `tick`. */
  readonly state: GameState;
  readonly events: EventBus<EngineEvents>;
  /** Prüft und führt einen Befehl aus. Ein Fehler wird zusätzlich als Ereignis `error` gemeldet. */
  dispatch(command: unknown): CommandResult;
  /** Lässt `dtMs` Millisekunden Spielzeit vergehen. Meldet `actorMoved`, wenn sich die Spielfigur bewegt. */
  tick(dtMs: number): void;
  /** Meldet `roomEntered` für den aktuellen Raum. Aufrufen, sobald die Zuhörer angemeldet sind. */
  start(): void;
  /**
   * Ersetzt die Definitionen, z. B. nach einer Änderung unter content/ im Entwicklungs-Build (FA-DEV-08). Der Zustand
   * bleibt unverändert. Fehlt der aktuelle Raum im neuen Inhalt, steht die Figur, bis er wieder da ist.
   */
  replaceContent(content: ContentIndex): void;
};

/** Laufzeit mit der Spielfigur aus game.json am Spawn `start.spawn` im Raum `start.room`. */
export function createRuntime(content: ContentIndex, start: { room: string; spawn: string }): Runtime {
  const state = initialGameState(content, start.room, start.spawn);
  const events = createEventBus<EngineEvents>();
  const speedOf = (c: ContentIndex) => c.characters.get(c.game?.player ?? "")?.def.speed ?? 0;
  let speed = speedOf(content);

  return {
    state,
    events,
    dispatch(command) {
      const result = runCommand({ content, state }, command);
      if (!result.ok) events.emit("error", result.error);
      return result;
    },
    tick(dtMs) {
      const room = content.rooms.get(state.room);
      if (!room || !advance(state.player, room.def, speed, dtMs)) return;
      const { x, y, facing, path } = state.player;
      events.emit("actorMoved", { actor: PLAYER, x, y, facing, moving: path.length > 0 });
    },
    start() {
      events.emit("roomEntered", { room: state.room });
    },
    replaceContent(next) {
      content = next; // `content` ist der Parameter von createRuntime, dispatch und tick lesen ihn bei jedem Aufruf.
      speed = speedOf(next);
    },
  };
}
