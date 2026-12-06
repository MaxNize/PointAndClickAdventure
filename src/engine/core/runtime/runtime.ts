// Laufzeit des Kerns (FA-E-07, Engine-Konzept: Zeitmodell, Befehle und Ereignisse). Besitzt Zustand und Zeit:
// `dispatch` nimmt Befehle an, `tick` lässt die Zeit laufen, Änderungen kommen über den Event-Bus.
import type { ContentIndex } from "../content/load.ts";
import { refuseAfterEnd } from "../effects/ending/ending.ts";
import { cutsceneAt, cutsceneStartError } from "../effects/cutscene/cutscene.ts";
import { moveFigures } from "../effects/figures/figure.ts";
import { createEffectRunner } from "../effects/runner.ts";
import { createApproach } from "../interaction/approach.ts";
import { partChanges, partVisibility } from "../scene/parts.ts";
import { onEnterOf } from "../effects/room/changeRoom.ts";
import type { EffectTask } from "../effects/types.ts";
import { memorySaveStore, type SaveStore } from "../save/saveStore.ts";
import type { ContentError, Effect, Facing } from "../schema/index.ts";
import { createWorld } from "../state/world.ts";
import { activityOf, advanceSpeaking, startSpeaking, type ActorActivity } from "./activity.ts";
import { runCommand, type CommandResult } from "./commands.ts";
import { createEventBus, type EngineEvents, type EventBus, type RuntimeError } from "./events.ts";
import { advance } from "./movement.ts";
import { initialGameState, type GameState } from "./state.ts";

/** Schlüssel der Spielfigur in Ereignissen, wie `data-actor` in der Darstellung. */
export const PLAYER = "player";

export type Runtime = {
  /** Lesen ja, ändern nur über `dispatch`, `tick`, `runEffects`, `speak` und `setFlag`. */
  readonly state: GameState;
  readonly events: EventBus<EngineEvents>;
  /** Aktueller Inhalt, z. B. für Kontextmenü und Klickziele der Darstellung (FA-E-06). Nur lesen. */
  readonly content: ContentIndex;
  /** Führt Effekte der Reihe nach aus (FA-E-17). Läuft schon ein Skript, kommen sie danach dran. `tick` schaltet weiter. */
  runEffects(effects: readonly Effect[]): void;
  /** true, solange ein Effekt blockiert oder Effekte warten (FA-E-17). */
  readonly busy: boolean;
  /** true, solange eine Aktion auf die Ankunft der Spielfigur wartet (Anlaufweg, FA-E-06). Nur lesen, z. B. für den Rekorder (FA-DEV-11). */
  readonly approaching: boolean;
  /**
   * Prüft und führt einen Befehl aus. Ein Fehler wird zusätzlich als Ereignis `error` gemeldet. Solange `busy` gilt,
   * lehnt er Befehle mit `command.busy` ab (Ausnahmen: `ALLOWED_WHILE_BUSY` in commands.ts).
   */
  dispatch(command: unknown): CommandResult;
  /**
   * Lässt `dtMs` Millisekunden Spielzeit vergehen: Bewegung, Sprechdauer, dann wartende Effekte (FA-E-17). Meldet
   * `actorMoved`, wenn sich die Spielfigur bewegt, und `actorActivityChanged`, wenn ein Akteur seinen Zustand wechselt
   * (FA-E-12, auch nach `dispatch`, `runEffects` und `speak`).
   */
  tick(dtMs: number): void;
  /**
   * Lässt einen Akteur (Schlüssel wie `data-actor`) `durationMs` lang sprechen, Zustand `talk` (FA-E-12). `tick` zählt
   * die Dauer herunter. Ohne Text, für Tests. Sprechtext kommt über den Effekt `say` (FA-E-18). Eine Dauer ≤ 0 beendet
   * das Sprechen.
   */
  speak(actor: string, durationMs: number): void;
  /**
   * Meldet `roomEntered` für den aktuellen Raum und lässt danach dessen `onEnter` laufen (FA-E-16). Einmal je Laufzeit
   * aufrufen, sobald die Zuhörer angemeldet sind.
   */
  start(): void;
  /**
   * Setzt (`on`, Vorgabe) oder löscht ein Flag, auf demselben Weg wie die Effekte `setFlag`/`clearFlag` (FA-E-17).
   * Meldet bei echtem Wechsel `flagChanged` und `partVisibilityChanged` je Raumteil, das dadurch wechselt (FA-E-23).
   */
  setFlag(flag: string, on?: boolean): void;
  /**
   * Spielt die Zwischensequenz `cutscene` ab Schritt `step` ab (FA-DEV-14, im DEV über `?cutscene=<id>&step=<n>`): Die
   * Schritte davor spult der Kern vor wie `skip`. Läuft schon ein Skript, kommt sie danach dran. Fehler
   * (`content.ref-missing`, `cutscene.step-invalid`, `game.ended`) liefert und meldet er als `error`, dann startet nichts.
   */
  startCutsceneAt(cutscene: string, step: number): CommandResult;
  /**
   * Ersetzt die Definitionen, z. B. nach einer Änderung unter content/ im Entwicklungs-Build (FA-DEV-08). Der Zustand
   * bleibt unverändert, `onEnter` läuft nicht erneut. Fehlt der aktuelle Raum im neuen Inhalt, steht die Figur, bis er
   * wieder da ist. `loadErrors` sind die Ladefehler des neuen Inhalts (FA-E-16: ungültige Räume).
   */
  replaceContent(content: ContentIndex, loadErrors?: readonly ContentError[]): void;
};

/** Zustand eines Akteurs (FA-E-12): Spielfigur und bewegte Nebenfiguren laufen, dazu `playAnimation` (FA-E-20). */
export function actorActivity(state: GameState, actor: string): ActorActivity {
  const pose = actor === PLAYER ? state.player : state.figures.get(actor);
  return activityOf((pose?.path.length ?? 0) > 0, state.speaking.has(actor), state.animating.get(actor));
}

/**
 * Laufzeit mit der Spielfigur aus game.json am Spawn `start.spawn` im Raum `start.room`. `loadErrors` sind die Fehler
 * beim Laden von `content`. Damit unterscheidet der Raumwechsel einen ungültigen von einem fehlenden Raum (FA-E-16).
 * `saveStore` ist der Speicherplatz für `save` (FA-E-21) und `load` (NF-V-03), ohne Angabe einer im Arbeitsspeicher.
 */
export function createRuntime(
  content: ContentIndex, start: { room: string; spawn: string }, loadErrors: readonly ContentError[] = [], saveStore: SaveStore = memorySaveStore(),
): Runtime {
  const state = initialGameState(content, start.room, start.spawn);
  const events = createEventBus<EngineEvents>();
  // Einziger Weg für Flag- und Inventarwechsel. `changeWorld` meldet dabei die Raumteile (FA-E-17, FA-E-23).
  // Die Höchstmenge kommt aus dem aktuellen Inhalt (FA-G-07).
  const maxCountOf = (item: string) => content.items.get(item)?.def.maxCount;
  const world = createWorld(state, events, (apply) => changeWorld(content, state, events, apply), maxCountOf);
  // `content` per Getter, weil `replaceContent` ihn ersetzt (FA-DEV-08).
  const effects = createEffectRunner({ get content() { return content; }, state, world, events, get loadErrors() { return loadErrors; } });
  const speedOf = (c: ContentIndex) => c.characters.get(c.game?.player ?? "")?.def.speed ?? 0;
  let speed = speedOf(content);
  // Drehung bei Ankunft am Ziel einer Aktion (FA-E-06), gemeldet wie jede Bewegung.
  const face = (facing: Facing) => {
    state.player.facing = facing;
    const { x, y } = state.player;
    events.emit("actorMoved", { actor: PLAYER, x, y, facing, moving: false });
  };
  // Hinlaufen, dann handeln (FA-E-06).
  const approach = createApproach({ get content() { return content; }, state, face });
  // Ein leerer Weg gilt als Ankunft: Nach einem Raumwechsel darf keine Aktion aus dem alten Raum mehr feuern, nach dem
  // Spielende (`endGame` leert den Weg, FA-E-22) gar keine.
  events.on("roomEntered", () => approach.cancel());
  // Nebenfiguren stehen beim Betreten wieder an ihrer Platzierung (FA-E-20, Asset-Vertrag: Zustand).
  events.on("roomEntered", () => state.figures.clear());
  events.on("gameEnded", () => approach.cancel());
  // Zuletzt gemeldeter Zustand je Akteur, fehlend heißt `idle`. Abgleich nach jedem Befehl und jedem Tick.
  const reported = new Map<string, ActorActivity>();
  const syncActivities = () => {
    for (const actor of new Set([PLAYER, ...state.speaking.keys(), ...state.figures.keys(), ...state.animating.keys(), ...reported.keys()])) {
      const activity = actorActivity(state, actor);
      if (activity === (reported.get(actor) ?? "idle")) continue;
      if (activity === "idle") reported.delete(actor);
      else reported.set(actor, activity);
      events.emit("actorActivityChanged", { actor, activity });
    }
  };
  // Reiht eine Aufgabe ein (FA-DEV-14) oder liefert und meldet den Fehler: `game.ended` nach dem Spielende (FA-E-22),
  // sonst den, den die Prüfung vorab findet.
  const queueTask = (found: RuntimeError | undefined, task: EffectTask): CommandResult => {
    const refused = refuseAfterEnd(state);
    const error = refused && !refused.ok ? refused.error : found;
    if (error) events.emit("error", error);
    else effects.runTask(task);
    syncActivities();
    return error ? { ok: false, error } : { ok: true };
  };

  return {
    state,
    events,
    get content() {
      return content;
    },
    runEffects(list) {
      effects.run(list);
      syncActivities();
    },
    get busy() {
      return effects.busy;
    },
    get approaching() {
      return approach.pending;
    },
    dispatch(command) {
      const ctx = { content, state, effects, busy: effects.busy, approach, runEffects: (list: readonly Effect[]) => effects.run(list), saveStore, events };
      const result = refuseAfterEnd(state) ?? runCommand(ctx, command);
      if (!result.ok) events.emit("error", result.error);
      syncActivities();
      return result;
    },
    tick(dtMs) {
      if (state.ended) return; // Nach dem Spielende steht die Zeit (FA-E-22).
      const room = content.rooms.get(state.room);
      if (room && advance(state.player, room.def, speed, dtMs)) {
        const { x, y, facing, path } = state.player;
        events.emit("actorMoved", { actor: PLAYER, x, y, facing, moving: path.length > 0 });
      }
      moveFigures(content, state, dtMs, events); // Nebenfiguren nach walkTo (FA-E-20)
      advanceSpeaking(state.speaking, dtMs);
      // Effekte nach Bewegung und Sprechen: Ein wartender Effekt sieht so schon den Stand dieses Ticks. Danach der
      // Abgleich, damit ein Effekt, der hier startet (z. B. `say`), im selben Tick gemeldet wird.
      effects.tick(dtMs);
      approach.arrive(); // nach den Effekten: Was hier startet, bekommt ab dem nächsten Tick Zeit (FA-E-06)
      syncActivities();
    },
    speak(actor, durationMs) {
      startSpeaking(state.speaking, actor, durationMs);
      syncActivities();
    },
    start() {
      events.emit("roomEntered", { room: state.room });
      effects.run(onEnterOf(content, state.room));
      syncActivities();
    },
    setFlag: (flag, on) => world.setFlag(flag, on),
    startCutsceneAt: (cutscene, step) => queueTask(cutsceneStartError(content, cutscene, step), cutsceneAt(cutscene, step)),
    replaceContent(next, nextErrors = []) {
      content = next; // `content` ist der Parameter von createRuntime, alle Methoden und die Effekte lesen ihn bei jedem Aufruf.
      loadErrors = nextErrors;
      speed = speedOf(next);
    },
  };
}

/** Umschließt jede Änderung an Flags oder Inventar (`around` in world.ts) und meldet jedes Raumteil, das dadurch wechselt. */
function changeWorld(content: ContentIndex, state: GameState, events: EventBus<EngineEvents>, change: () => void) {
  const room = content.rooms.get(state.room)?.def ?? {};
  const before = partVisibility(room, state);
  change();
  for (const e of partChanges(before, partVisibility(room, state))) events.emit("partVisibilityChanged", e);
}
