// Weg der Türfahrt, während sie schon läuft. Die Suche rechnet je Bild nur ein Stück, denn am Anfang steht die Kamera ohnehin. Und eine
// Szene im neuen Raum rückt ihre Figuren erst ein Bild nach dem Klick an ihren Platz: Dann beginnt sie von vorn.
import { Box2, Vector2, type Vector3 } from "three";
import type { Actors, ActorView } from "./actorTypes.ts";
import type { StageRoom } from "./stage.ts";
import { calmExit } from "./rideCalm.ts";
import { DEFAULT_OUTLINE } from "./roomShape.ts";
import { cutsIn } from "./rideCut.ts";
import { pendingPlan, planSteps, type TransitEnds, type TransitPlan } from "./transitPath.ts";

/** So lange (s) nach dem Start zählt noch, wer sich hinstellt. Die Fahrt beginnt erst, wenn der neue Raum steht (doorWait.ts). */
const SETTLED = 0.3;
/** Ab hier (m) steht jemand woanders. */
const MOVED = 0.05;
/** So viele Punkte (rideSearch.ts) sieht die Suche je Bild an, dann wartet sie auf das nächste. Der angefangene Abschnitt wird noch fertig. */
export const PROBES_PER_FRAME = 6000;
/** Auf einem langsamen Rechner hört sie schon nach dieser Zeit (ms) auf. Am Fund ändert das nichts. */
const MS_PER_FRAME = 4;

export type Route = { /** Bis der Weg gefunden ist, gilt nur ihr Anfang (`pendingPlan`). */ readonly plan: TransitPlan; /** Vor jedem Bild. `t` ist die Zeit der Fahrt im letzten Bild, `next` die in diesem. */ check(t: number, next: number): void };

/** Mitte des Raums auf dem Boden */
function middleOf({ frame, world }: StageRoom): Vector3 {
  const { x, y } = new Box2().setFromPoints((world.frame.outline ?? DEFAULT_OUTLINE).map(([x, y]) => new Vector2(x, y))).getCenter(new Vector2());
  return frame.toWorld([x, y]);
}

/** Beim Aufruf sind beide Räume zu sehen. `sequences`: was im Kern gerade läuft, nach einem Bild auch die Szene im neuen Raum */
export function createRoute(ends: Omit<TransitEnds, "figures">, rooms: readonly [StageRoom, StageRoom], actors: Pick<Actors, "view">, sequences: readonly string[], now = () => performance.now()): Route {
  /** Wer einmal zu sehen war, zählt weiter: `transit.ts` blendet Doppelgänger aus, die Kamera kommt trotzdem an ihnen vorbei. */
  const known = new Set<ActorView>();
  const places = (): Vector3[] => {
    for (const { id, def } of rooms) for (const { character } of def.characters ?? []) { const v = actors.view(`figur-${character}`, id); if (v?.root.visible) known.add(v); }
    return [...known].map((v) => v.root.position.clone());
  };
  function* search(): Generator<number, TransitPlan> {
    const made = yield* planSteps({ ...ends, figures });
    yield PROBES_PER_FRAME; // Der Rest kostet auch Zeit und bekommt sein eigenes Bild.
    return rooms[1].world.cameras.einfahrt ? calmExit(made, figures, { cuts: cut, middle: middleOf(rooms[1]) }) : made;
  }
  let figures = places(), cut = cutsIn(rooms[1].world, sequences), steps: Generator<number, TransitPlan> | undefined = search(), { plan, until } = pendingPlan({ ...ends, figures });
  /** Sucht weiter, bis `probes` Punkte angesehen sind oder der Weg feststeht */
  const advance = (probes: number) => {
    const started = now(), rushed = probes === Infinity;
    for (let left = probes; steps && left > 0 && (rushed || now() - started < MS_PER_FRAME);) {
      const { done, value } = steps.next();
      if (done) { plan = value; steps = undefined; } else left -= value;
    }
  };
  /** Hat sich in den ersten Bildern jemand hingestellt, gilt der alte Weg nicht mehr. */
  const settle = () => {
    const there = places(), cuts = cutsIn(rooms[1].world, sequences);
    if (cuts === cut && there.length === figures.length && there.every((p, i) => p.distanceTo(figures[i]!) < MOVED)) return;
    figures = there;
    cut = cuts;
    steps = search();
    ({ plan, until } = pendingPlan({ ...ends, figures }));
  };
  return {
    get plan() { return plan; },
    check(t, next) {
      if (t < SETTLED) settle();
      // Fährt die Kamera in diesem Bild los, muss der Weg feststehen. Das trifft nur sehr lange Bilder oder einen Klick, der alles beschleunigt.
      advance(next < until ? PROBES_PER_FRAME : Infinity);
    },
  };
}
