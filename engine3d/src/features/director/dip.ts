// Beginnt die Szene hinter der Tür dunkel, dunkelt die Fahrt an ihrem Ende auf deren ersten Wert ab. Sonst spränge das Bild von hell auf dunkel,
// sobald die Szene übernimmt. Die Fahrt dauert dadurch nicht länger. Gegenstück am Anfang der Fahrt: rise.ts.
import { brightness } from "../../world/passage.ts";

/** So lange (s) vor dem Ende der Fahrt beginnt es. */
export const DIP_SEC = 1.4;

export type Dip = {
  /** Eine neue Fahrt beginnt. */
  reset(): void;
  /** Belichtung in diesem Bild. `light`: die der Fahrt, `goal`: erster Wert der Szene, `left`: So lange (s) fährt die Kamera danach noch. */
  apply(dt: number, light: number, goal: number, left: number): number;
};

export function createDip(): Dip {
  /** Anteil, der schon geschafft ist. Er wächst nur: Wird die Fahrt durch einen Klick schneller, geht der Rest schneller, springt aber nicht. */
  let done = 0;
  return {
    reset() { done = 0; },
    apply(dt, light, goal, left) {
      if (left < DIP_SEC && left + dt > 0) done += ((1 - done) * dt) / (left + dt);
      return goal + (light - goal) * brightness(1 - done);
    },
  };
}
