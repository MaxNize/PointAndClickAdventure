// Uhr der Testraum-Laufzeit (FA-DEV-17, Architektur: Testraum). Treibt `tick`: Bewegung, Sprechdauer und Effekte.
// Legt try/catch um jeden Frame: Wirft ein rohes Asset beim Zeichnen (z. B. in `place` bei `actorMoved`), läuft die
// Schleife weiter und meldet `render.frame-failed`, dieselbe Meldung nur einmal, bis wieder ein Frame gelingt.
// Von sich aus laufen Figuren- und Raumanimationen auf dem GSAP-Ticker, nicht über diese Uhr. Ein Werkzeug kann GSAP
// in `wrapClock` übernehmen und aus derselben Uhr treiben (so die Zeitsteuerung, FA-DEV-20): Dann fängt diese Uhr auch
// Ausnahmen aus GSAP-Callbacks. Werkzeuge legen ihre eigene Uhr darum (`wrapClock`).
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
