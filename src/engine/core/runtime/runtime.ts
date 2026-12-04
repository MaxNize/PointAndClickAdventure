// Laufzeit des Kerns (FA-E-07, Engine-Konzept: Zeitmodell, Befehle und Ereignisse). Besitzt Zustand und Zeit:
// `dispatch` nimmt Befehle an, `tick` lässt die Zeit laufen, Änderungen kommen über den Event-Bus.
import type { ContentIndex } from "../content/load.ts";
import { createEffectRunner } from "../effects/runner.ts";
import type { Effect } from "../schema/index.ts";
import { createWorld } from "../state/world.ts";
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
  /** Führt Effekte der Reihe nach aus (FA-E-17). Läuft schon ein Skript, kommen sie danach dran. `tick` schaltet weiter. */
  runEffects(effects: readonly Effect[]): void;
  /** true, solange ein Effekt blockiert oder Effekte warten (FA-E-17). */
  readonly busy: boolean;
  /** Prüft und führt einen Befehl aus. Ein Fehler wird zusätzlich als Ereignis `error` gemeldet. */
  dispatch(command: unknown): CommandResult;
  /** Lässt `dtMs` Millisekunden Spielzeit vergehen. Meldet `actorMoved`, wenn sich die Spielfigur bewegt. */
  tick(dtMs: number): void;
  /** Meldet `roomEntered` für den aktuellen Raum. Aufrufen, sobald die Zuhörer angemeldet sind. */
  start(): void;
};

/** Laufzeit mit der Spielfigur aus game.json am Spawn `start.spawn` im Raum `start.room`. */
export function createRuntime(content: ContentIndex, start: { room: string; spawn: string }): Runtime {
  const state = initialGameState(content, start.room, start.spawn);
  const events = createEventBus<EngineEvents>();
  const world = createWorld(state, events);
  // `content` per Getter, weil die Laufzeit den Inhalt ersetzen kann (FA-DEV-08).
  const effects = createEffectRunner({ get content() { return content; }, state, world, events });
  const speed = content.characters.get(content.game?.player ?? "")?.def.speed ?? 0;

  return {
    state,
    events,
    runEffects: (list) => effects.run(list),
    get busy() {
      return effects.busy;
    },
    dispatch(command) {
      const result = runCommand({ content, state }, command);
      if (!result.ok) events.emit("error", result.error);
      return result;
    },
    tick(dtMs) {
      effects.tick(dtMs);
      const room = content.rooms.get(state.room);
      if (!room || !advance(state.player, room.def, speed, dtMs)) return;
      const { x, y, facing, path } = state.player;
      events.emit("actorMoved", { actor: PLAYER, x, y, facing, moving: path.length > 0 });
    },
    start() {
      events.emit("roomEntered", { room: state.room });
    },
  };
}
