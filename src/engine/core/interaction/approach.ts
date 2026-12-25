// Hinlaufen, dann handeln (FA-E-06, Engine-Konzept: Kontextmenü „Vor jeder Aktion läuft die Spielfigur zum
// `walkTo`-Punkt des Ziels und dreht sich in die angegebene Richtung“). Eine vorgemerkte Aktion läuft, sobald die
// Spielfigur am Ziel steht. Genutzt von `interact`, mit FA-E-16 auch von `exit` (hinlaufen, dann Raumwechsel).
// Der Anlaufweg zählt nicht als busy: Die Laufzeit nimmt währenddessen Befehle an, jeder angenommene Befehl außer
// `skip`, `choose`, `craft`, `save` und `load` verwirft die vorgemerkte Aktion (`cancel` in `runCommand`). Flüchtig, gehört nicht in den Spielstand.
import type { ContentIndex } from "../content/load.ts";
import type { RuntimeError } from "../runtime/events.ts";
import { planWalk } from "../runtime/movement.ts";
import type { GameState } from "../runtime/state.ts";
import type { Facing, Point } from "../schema/index.ts";

export type ApproachGoal = {
  /** Zielpunkt in viewBox-Einheiten, liegt außerhalb der Fläche, führt der Weg zum nächsten Randpunkt (FA-E-09) */
  to: Point;
  /** Blickrichtung bei Ankunft, ohne Angabe bleibt die Richtung des letzten Teilstücks */
  facing?: Facing;
};

export type ApproachResult = { ok: true } | { ok: false; error: RuntimeError };

export type Approach = {
  /** true, solange eine Aktion auf die Ankunft wartet */
  readonly pending: boolean;
  /**
   * Lässt die Spielfigur zu `goal.to` laufen und merkt `then` vor. Ersetzt eine vorgemerkte Aktion. Steht die Figur
   * schon dort, dreht sie sich und `then` läuft sofort. Ohne Weg ändert sich nichts und es kommt der Fehler der Wegsuche.
   * `then` ist beliebig: eine Effektliste starten (`interact`) oder den Raum wechseln (`exit`, FA-E-16).
   */
  start(goal: ApproachGoal, then: () => void): ApproachResult;
  /** Verwirft die vorgemerkte Aktion. Die Figur läuft ihren Weg weiter. */
  cancel(): void;
  /** Nach jeder Bewegung aufrufen (`tick`): Steht die Figur, dreht sie sich und die Aktion läuft, genau einmal. */
  arrive(): void;
};

export type ApproachContext = {
  /** Aktueller Inhalt, bei jedem Zugriff neu lesen (FA-DEV-08) */
  readonly content: ContentIndex;
  readonly state: GameState;
  /** Setzt die Blickrichtung der Spielfigur und meldet sie (`actorMoved`). */
  face(facing: Facing): void;
};

type Pending = { facing?: Facing; then: () => void };

export function createApproach(ctx: ApproachContext): Approach {
  let pending: Pending | undefined;

  const arrive = () => {
    if (!pending || ctx.state.player.path.length > 0) return;
    const { facing, then } = pending;
    pending = undefined; // vor `then`, damit `then` selbst wieder hinlaufen lassen darf
    if (facing && facing !== ctx.state.player.facing) ctx.face(facing);
    then();
  };

  return {
    get pending() {
      return pending !== undefined;
    },
    start(goal, then) {
      const room = ctx.content.rooms.get(ctx.state.room);
      if (!room) return { ok: false, error: { code: "state.ref-missing", message: `Raum „${ctx.state.room}“ gibt es nicht` } };
      const walk = planWalk(room.def.walkable, ctx.state.player, goal.to);
      if (!walk.ok) return walk;
      pending = { facing: goal.facing, then };
      arrive();
      return { ok: true };
    },
    cancel() {
      pending = undefined;
    },
    arrive,
  };
}
