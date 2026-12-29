// Jeder Raumwechsel in der Darstellung: durch die Tür (transit.ts) oder ohne (passage.ts). Verbindet eine Tür beide Räume, geht
// es immer durch sie, mit einer Fahrt oder, wenn sie auf dieser Seite `how` nennt, mit einem Schnitt. Beginnt ein Wechsel, während
// der andere noch läuft, endet der sofort. War vom Raum dazwischen noch nichts zu sehen (übersprungene Szene), kommt er auch nie
// ins Bild: Eine Blende oder ein Schnitt führt vom alten direkt in den letzten.
// Bei „Bewegung verringern“ fährt keine Kamera durch die Tür, dort führt immer eine Blende in den nächsten Raum. Hat eine Sequenz das
// Bild abgeblendet, fährt sie auch nicht, dort kommt ein Schnitt im Dunkeln (darkEnd.ts).
import { calmMotion } from "../app/motion.ts";
import { createDarkEnd } from "./darkEnd.ts";
import { doorFrom } from "./doors.ts";
import { createPassage, type PassageDeps, type PassageRide } from "./passage.ts";
import type { Passage } from "./passageSchema.ts";
import { createTransit } from "./transit.ts";

/** Statt der Fahrt durch die Tür: bei „Bewegung verringern“, an einer Tür mit `how` und nach einer Abblende */
const INSTEAD: Passage = { how: "blende", ms: 800 }, CUT: Passage = { how: "schnitt" };

export function createTravel(deps: PassageDeps): Omit<PassageRide, "before"> {
  const ride = createTransit(deps), passage = createPassage(deps), both = [ride, passage], dark = createDarkEnd(deps);
  const doorOf = (from: string, to: string) => doorFrom(deps.stage.worlds, from, to);
  /** Was statt der Fahrt durch die Tür kommt. `undefined`: Die Kamera fährt, oder es gibt keine Tür. */
  const instead = (from: string, to: string): Passage | undefined => {
    const door = doorOf(from, to);
    if (!door) return undefined;
    if (calmMotion()) return INSTEAD;
    return door.how || dark() ? CUT : undefined;
  };
  const skip = (seen: string, between: string, to: string) => {
    const { stage, actors, host } = deps;
    if (seen !== to) {
      const way = instead(seen, to);
      if (doorOf(seen, to) && !way) ride.start(seen, to);
      // Verbindet beide keine Tür, bleibt der Schnitt der Tür, durch die es zuletzt ging.
      else passage.start(between, to, { from: seen, way: way ?? instead(between, to) });
      return;
    }
    stage.sync(host.runtime.state, { snap: true, room: to });
    actors.reset(to, { player: true });
    actors.refresh();
  };
  return {
    get active() { return ride.active || passage.active; },
    get waiting() { return ride.waiting || passage.waiting; },
    get skipped() { return passage.skipped; },
    start(from, to) {
      // Der Raum dazwischen steht vielleicht nie: Es geht vom sichtbaren direkt in den letzten.
      const seen = ride.waiting && ride.before !== from ? ride.before : undefined;
      if (seen !== undefined) { ride.drop(); skip(seen, from, to); return; }
      const door = doorOf(from, to), way = instead(from, to);
      if (door && passage.before) passage.start(from, to, { way: passage.before });
      else if (door && !way) { passage.finish(); ride.start(from, to); }
      else if (ride.before) { passage.start(from, to, { from: ride.before, way }); ride.drop(); }
      else { ride.finish(); passage.start(from, to, { way }); }
    },
    hurry() { for (const w of both) w.hurry(); },
    update(dtSec) { for (const w of both) w.update(dtSec); deps.look.rideLeft = ride.left; },
    finish() { for (const w of both) w.finish(); },
    applyCamera() { for (const w of both) w.applyCamera(); },
  };
}
