// Jeder Raumwechsel in der Darstellung: durch die Tür (transit.ts) oder ohne (passage.ts). Verbindet eine Tür beide Räume, geht
// es immer durch sie. Beginnt ein Wechsel, während der andere noch läuft, endet der sofort. War vom Raum dazwischen noch nichts
// zu sehen (übersprungene Szene), kommt er auch nie ins Bild: Eine Blende oder ein Schnitt führt vom alten direkt in den letzten.
import { doorBetween } from "./doors.ts";
import { createPassage, type PassageDeps, type PassageRide } from "./passage.ts";
import { createTransit } from "./transit.ts";

export function createTravel(deps: PassageDeps): Omit<PassageRide, "before"> {
  const ride = createTransit(deps), passage = createPassage(deps), both = [ride, passage];
  return {
    get active() { return ride.active || passage.active; },
    get waiting() { return ride.waiting || passage.waiting; },
    get skipped() { return passage.skipped; },
    start(from, to) {
      const door = doorBetween(deps.stage.worlds, from, to) !== undefined;
      if (door && passage.before) passage.start(from, to, { way: passage.before });
      else if (door) { passage.finish(); ride.start(from, to); }
      else if (ride.before) { passage.start(from, to, { from: ride.before }); ride.drop(); }
      else { ride.finish(); passage.start(from, to); }
    },
    hurry() { for (const w of both) w.hurry(); },
    update(dtSec) { for (const w of both) w.update(dtSec); },
    finish() { for (const w of both) w.finish(); },
    applyCamera() { for (const w of both) w.applyCamera(); },
  };
}
