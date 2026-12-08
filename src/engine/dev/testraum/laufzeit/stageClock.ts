// Uhr der Testraum-Laufzeit (FA-DEV-17, Architektur: Testraum). Legt try/catch um jeden Frame: Wirft ein rohes Asset
// beim Zeichnen (z. B. eine kaputte Animation), läuft die Schleife weiter und meldet `render.frame-failed`. Dieselbe
// Meldung kommt nur einmal, bis wieder ein Frame gelingt. Werkzeuge legen ihre eigene Uhr darum (`wrapClock`, FA-DEV-20).
import type { RuntimeError } from "../../../core/runtime/events.ts";
import type { Clock } from "../../../core/runtime/clock.ts";

const messageOf = (e: unknown) => (e instanceof Error ? e.message : String(e));

export function stageClock(base: Clock, onError: (error: RuntimeError) => void): Clock {
  return {
    start(onFrame) {
      let failing: string | undefined;
      return base.start((dtMs) => {
        try {
          onFrame(dtMs);
          failing = undefined;
        } catch (e) {
          const message = messageOf(e);
          if (message !== failing) onError({ code: "render.frame-failed", message: `Frame abgebrochen: ${message}` });
          failing = message;
        }
      });
    },
  };
}
