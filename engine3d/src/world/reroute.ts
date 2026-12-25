// Weg der Türfahrt, solange sich am Anfang noch jemand hinstellt: Eine Szene im neuen Raum rückt ihre Figuren erst ein Bild
// nach dem Klick an ihren Platz.
import type { Vector3 } from "three";
import type { Actors, ActorView } from "./actorTypes.ts";
import type { StageRoom } from "./stage.ts";
import { calmExit } from "./rideCalm.ts";
import { calmArrival, cutsIn } from "./rideCut.ts";
import { planTransit, type TransitEnds, type TransitPlan } from "./transitPath.ts";

/** So lange (s) zählt noch, wer sich hinstellt, ab dem Start oder ab dem Bild, in dem der neue Raum dazukommt. */
const SETTLED = 0.3;
/** Ab hier (m) steht jemand woanders. */
const MOVED = 0.05;

export type Route = { readonly plan: TransitPlan; /** Vor jedem Bild, `t` ist die Zeit der Fahrt. `open`: Beide Räume sind zu sehen. */ check(t: number, open: boolean): void };

/** Beim Aufruf sind beide Räume zu sehen. `sequences`: was im Kern gerade läuft, nach einem Bild auch die Szene im neuen Raum */
export function createRoute(ends: Omit<TransitEnds, "figures">, rooms: readonly [StageRoom, StageRoom], actors: Pick<Actors, "view">, sequences: readonly string[]): Route {
  /** Wer einmal zu sehen war, zählt weiter: `transit.ts` blendet Doppelgänger und den ladenden Raum aus, die Kamera kommt trotzdem an ihnen vorbei. */
  const known = new Set<ActorView>();
  const places = (): Vector3[] => {
    for (const { id, def } of rooms) for (const { character } of def.characters ?? []) { const v = actors.view(`figur-${character}`, id); if (v?.root.visible) known.add(v); }
    return [...known].map((v) => v.root.position.clone());
  };
  const make = () => { const made = planTransit({ ...ends, figures }); return cut ? calmArrival(made) : rooms[1].world.cameras.einfahrt ? calmExit(made) : made; };
  let figures = places(), cut = cutsIn(rooms[1].world, sequences), plan = make(), until = SETTLED;
  return {
    get plan() { return plan; },
    check(t, open) {
      if (!open) until = t + SETTLED;
      if (t >= until) return;
      const now = places(), cuts = cutsIn(rooms[1].world, sequences);
      if (cuts === cut && now.length === figures.length && now.every((p, i) => p.distanceTo(figures[i]!) < MOVED)) return;
      figures = now;
      cut = cuts;
      plan = make();
    },
  };
}
