// Laufzeit des Kerns (FA-E-07, Engine-Konzept: Zeitmodell, Befehle und Ereignisse). Besitzt Zustand und Zeit:
// `dispatch` nimmt Befehle an, `tick` lässt die Zeit laufen, Änderungen kommen über den Event-Bus.
import type { ContentIndex } from "../content/load.ts";
import { partChanges, partVisibility } from "../scene/parts.ts";
import { activityOf, advanceSpeaking, startSpeaking, type ActorActivity } from "./activity.ts";
import { runCommand, type CommandResult } from "./commands.ts";
import { createEventBus, type EngineEvents, type EventBus } from "./events.ts";
import { advance } from "./movement.ts";
import { initialGameState, type GameState } from "./state.ts";

/** Schlüssel der Spielfigur in Ereignissen, wie `data-actor` in der Darstellung. */
export const PLAYER = "player";

export type Runtime = {
  /** Lesen ja, ändern nur über `dispatch`, `tick`, `speak` und `setFlag`. */
  readonly state: GameState;
  readonly events: EventBus<EngineEvents>;
  /** Prüft und führt einen Befehl aus. Ein Fehler wird zusätzlich als Ereignis `error` gemeldet. */
  dispatch(command: unknown): CommandResult;
  /**
   * Lässt `dtMs` Millisekunden Spielzeit vergehen. Meldet `actorMoved`, wenn sich die Spielfigur bewegt, und
   * `actorActivityChanged`, wenn ein Akteur seinen Zustand wechselt (FA-E-12, auch nach `dispatch` und `speak`).
   */
  tick(dtMs: number): void;
  /**
   * Lässt einen Akteur (Schlüssel wie `data-actor`) `durationMs` lang sprechen, Zustand `talk` (FA-E-12). `tick` zählt
   * die Dauer herunter. Hier dockt der Effekt `say` an (FA-E-18). Eine Dauer ≤ 0 beendet das Sprechen.
   */
  speak(actor: string, durationMs: number): void;
  /** Meldet `roomEntered` für den aktuellen Raum. Aufrufen, sobald die Zuhörer angemeldet sind. */
  start(): void;
  /** Setzt (`on`, Vorgabe) oder löscht ein Flag. Meldet `partVisibilityChanged` je Raumteil, das dadurch wechselt. */
  setFlag(flag: string, on?: boolean): void;
  /**
   * Ersetzt die Definitionen, z. B. nach einer Änderung unter content/ im Entwicklungs-Build (FA-DEV-08). Der Zustand
   * bleibt unverändert. Fehlt der aktuelle Raum im neuen Inhalt, steht die Figur, bis er wieder da ist.
   */
  replaceContent(content: ContentIndex): void;
};

/** Zustand eines Akteurs: Nur die Spielfigur läuft bisher, alle anderen stehen oder sprechen (FA-E-12). */
export function actorActivity(state: GameState, actor: string): ActorActivity {
  return activityOf(actor === PLAYER && state.player.path.length > 0, state.speaking.has(actor));
}

/** Laufzeit mit der Spielfigur aus game.json am Spawn `start.spawn` im Raum `start.room`. */
export function createRuntime(content: ContentIndex, start: { room: string; spawn: string }): Runtime {
  const state = initialGameState(content, start.room, start.spawn);
  const events = createEventBus<EngineEvents>();
  const speedOf = (c: ContentIndex) => c.characters.get(c.game?.player ?? "")?.def.speed ?? 0;
  let speed = speedOf(content);
  // Zuletzt gemeldeter Zustand je Akteur, fehlend heißt `idle`. Abgleich nach jedem Befehl und jedem Tick.
  const reported = new Map<string, ActorActivity>();
  const syncActivities = () => {
    for (const actor of new Set([PLAYER, ...state.speaking.keys(), ...reported.keys()])) {
      const activity = actorActivity(state, actor);
      if (activity === (reported.get(actor) ?? "idle")) continue;
      if (activity === "idle") reported.delete(actor);
      else reported.set(actor, activity);
      events.emit("actorActivityChanged", { actor, activity });
    }
  };

  return {
    state,
    events,
    dispatch(command) {
      const result = runCommand({ content, state }, command);
      if (!result.ok) events.emit("error", result.error);
      syncActivities();
      return result;
    },
    tick(dtMs) {
      const room = content.rooms.get(state.room);
      if (room && advance(state.player, room.def, speed, dtMs)) {
        const { x, y, facing, path } = state.player;
        events.emit("actorMoved", { actor: PLAYER, x, y, facing, moving: path.length > 0 });
      }
      advanceSpeaking(state.speaking, dtMs);
      syncActivities();
    },
    speak(actor, durationMs) {
      startSpeaking(state.speaking, actor, durationMs);
      syncActivities();
    },
    start() {
      events.emit("roomEntered", { room: state.room });
    },
    setFlag(flag, on = true) {
      changeWorld(content, state, events, () => void (on ? state.flags.add(flag) : state.flags.delete(flag)));
    },
    replaceContent(next) {
      content = next; // `content` ist der Parameter von createRuntime, dispatch, tick und setFlag lesen ihn bei jedem Aufruf.
      speed = speedOf(next);
    },
  };
}

/** Ändert Flags oder Inventar über `change` und meldet jedes Raumteil, dessen Sichtbarkeit dadurch wechselt. */
function changeWorld(content: ContentIndex, state: GameState, events: EventBus<EngineEvents>, change: () => void) {
  const room = content.rooms.get(state.room)?.def ?? {};
  const before = partVisibility(room, state);
  change();
  for (const e of partChanges(before, partVisibility(room, state))) events.emit("partVisibilityChanged", e);
}
