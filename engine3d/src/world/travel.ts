// Jeder Raumwechsel in der Darstellung: durch die Tür (transit.ts) oder ohne (passage.ts). Verbindet eine Tür beide Räume, geht
// es immer durch sie. Beginnt ein Wechsel, während der andere noch läuft, endet der sofort. War vom Raum dazwischen noch nichts
// zu sehen (übersprungene Szene), kommt er auch nie ins Bild: Eine Blende oder ein Schnitt führt vom alten direkt in den letzten.
// Bei „Bewegung verringern“ fährt keine Kamera durch die Tür, dort führt immer eine Blende in den nächsten Raum.
import { calmMotion } from "../app/motion.ts";
import { doorBetween } from "./doors.ts";
import { createPassage, type PassageDeps, type PassageRide } from "./passage.ts";
import type { Passage } from "./passageSchema.ts";
import { createTransit } from "./transit.ts";

/** Statt der Fahrt durch die Tür */
const INSTEAD: Passage = { how: "blende", ms: 800 };

export function createTravel(deps: PassageDeps): Omit<PassageRide, "before"> {
  const ride = createTransit(deps), passage = createPassage(deps), both = [ride, passage];
  const joined = (from: string, to: string) => doorBetween(deps.stage.worlds, from, to) !== undefined;
  const skip = (seen: string, between: string, to: string) => {
    const { stage, actors, host } = deps;
    if (seen !== to) { const door = joined(seen, to); if (door && !calmMotion()) ride.start(seen, to); else passage.start(between, to, { from: seen, way: door ? INSTEAD : undefined }); return; }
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
      const door = joined(from, to), way = door ? INSTEAD : undefined;
      if (door && passage.before) passage.start(from, to, { way: passage.before });
      else if (door && !calmMotion()) { passage.finish(); ride.start(from, to); }
      else if (ride.before) { passage.start(from, to, { from: ride.before, way }); ride.drop(); }
      else { ride.finish(); passage.start(from, to, { way }); }
    },
    hurry() { for (const w of both) w.hurry(); },
    update(dtSec) { for (const w of both) w.update(dtSec); },
    finish() { for (const w of both) w.finish(); },
    applyCamera() { for (const w of both) w.applyCamera(); },
  };
}
