// Gibt das Bild nach einer Abblende zurück. Zwischen zwei Räumen ruht das Pult, und niemand sonst stellt die Belichtung: Die Türfahrt liefe
// so dunkel, wie die Sequenz davor aufgehört hat. Von dort steigt eine Obergrenze ruhig an. Blendet im neuen Raum schon eine Szene auf, gilt ihr Wert.
import { brightness } from "../../world/passage.ts";

/** So lange (s) wird es hell. */
export const RISE_SEC = 1.4;

export type Rise = {
  /** Beginnt bei dieser Belichtung, ab 1 gibt es nichts aufzublenden. */
  begin(exposure: number): void;
  end(): void;
  /** Heller darf das Bild jetzt nicht sein. Je Bild einmal, `undefined`: keine Grenze. */
  limit(dt: number): number | undefined;
};

export function createRise(): Rise {
  let run: { from: number; t: number } | undefined;
  return {
    begin(from) { run = from < 1 ? { from, t: 0 } : undefined; },
    end() { run = undefined; },
    limit(dt) {
      if (!run) return undefined;
      run.t += dt;
      const { from, t } = run;
      if (t >= RISE_SEC) run = undefined;
      return from + (1 - from) * brightness(t / RISE_SEC);
    },
  };
}
