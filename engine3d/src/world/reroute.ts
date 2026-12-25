// Weg der Türfahrt, solange sich am Anfang noch jemand hinstellt: Eine Szene im neuen Raum rückt ihre Figuren erst ein Bild
// nach dem Klick an ihren Platz.
import type { Vector3 } from "three";
import type { Actors, ActorView } from "./actorTypes.ts";
import type { StageRoom } from "./stage.ts";
import { calmExit } from "./rideCalm.ts";
import { calmArrival, cutsIn } from "./rideCut.ts";
import { planTransit, type TransitEnds, type TransitPlan } from "./transitPath.ts";

/** So lange (s) nach dem Start zählt noch, wer sich hinstellt. Die Fahrt beginnt erst, wenn der neue Raum steht (doorWait.ts). */
const SETTLED = 0.3;
/** Ab hier (m) steht jemand woanders. */
const MOVED = 0.05;

export type Route = { readonly plan: TransitPlan; /** Vor jedem Bild, `t` ist die Zeit der Fahrt. */ check(t: number): void };

/** Beim Aufruf sind beide Räume zu sehen. `sequences`: was im Kern gerade läuft, nach einem Bild auch die Szene im neuen Raum */
export function createRoute(ends: Omit<TransitEnds, "figures">, rooms: readonly [StageRoom, StageRoom], actors: Pick<Actors, "view">, sequences: readonly string[]): Route {
  /** Wer einmal zu sehen war, zählt weiter: `transit.ts` blendet Doppelgänger aus, die Kamera kommt trotzdem an ihnen vorbei. */
  const known = new Set<ActorView>();
  const places = (): Vector3[] => {
    for (const { id, def } of rooms) for (const { character } of def.characters ?? []) { const v = actors.view(`figur-${character}`, id); if (v?.root.visible) known.add(v); }
    return [...known].map((v) => v.root.position.clone());
  };
  const make = () => { const made = planTransit({ ...ends, figures }); return cut ? calmArrival(made, figures) : rooms[1].world.cameras.einfahrt ? calmExit(made, figures) : made; };
  let figures = places(), cut = cutsIn(rooms[1].world, sequences), plan = make();
  return {
    get plan() { return plan; },
    check(t) {
      if (t >= SETTLED) return;
      const now = places(), cuts = cutsIn(rooms[1].world, sequences);
      if (cuts === cut && now.length === figures.length && now.every((p, i) => p.distanceTo(figures[i]!) < MOVED)) return;
      figures = now;
      cut = cuts;
      plan = make();
    },
  };
}
