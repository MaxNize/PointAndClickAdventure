// Jeder Raumwechsel in der Darstellung: durch die Tür (transit.ts) oder ohne (passage.ts). Verbindet eine Tür beide Räume, geht
// es immer durch sie. Beginnt ein Wechsel, während der andere noch läuft, endet der sofort.
import { doorBetween } from "./doors.ts";
import { createPassage, type PassageDeps, type PassageRide } from "./passage.ts";
import { createTransit } from "./transit.ts";

export function createTravel(deps: PassageDeps): PassageRide {
  const ride = createTransit(deps), passage = createPassage(deps), both = [ride, passage];
  return {
    get active() { return ride.active || passage.active; },
    get waiting() { return ride.waiting || passage.waiting; },
    get skipped() { return passage.skipped; },
    start(from, to) {
      const [next, other] = doorBetween(deps.stage.worlds, from, to) ? [ride, passage] : [passage, ride];
      other.finish();
      next.start(from, to);
    },
    hurry() { for (const w of both) w.hurry(); },
    update(dtSec) { for (const w of both) w.update(dtSec); },
    finish() { for (const w of both) w.finish(); },
    applyCamera() { for (const w of both) w.applyCamera(); },
  };
}
