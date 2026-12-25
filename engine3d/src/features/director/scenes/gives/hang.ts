// Der Nehmer macht seine Hand frei (FA-E-41): Streckt ihm jemand etwas hin (`offers`), hängt er mit der Hand an die Schlaufe am Gürtel, was
// er rechts hält, bevor er zugreift. Vita tut das mit ihrem Kolben. Ohne `anchor:guertel` geschieht nichts (carrier.ts).
import { MathUtils } from "three/webgpu";

const { smootherstep, clamp } = MathUtils;
/** Sekunden: Hand an der Schlaufe, losgelassen, zurück */
const HANG = { there: 0.85, loose: 1, back: 1.6 } as const;
/** So weit ist die Hand an der Schlaufe, so weit hängt es darin, je 0 bis 1 */
export type Hang = { hand: number; loop: number };

/** `right`: Er braucht die Hand `_r`. */
export function createHang(right: boolean) {
  let done = 0;
  return {
    /** `taken`: Er gehört ihm schon oder wandert gerade zu ihm. Kommt das ohne Vorlauf, bleibt für das Einhängen keine Zeit. */
    step(dt: number, offers: boolean, taken: boolean, snap: boolean) {
      const on = right && (taken ? done > 0 : offers);
      done = snap ? Number(on) * HANG.back : clamp(done + (on ? dt : -dt), 0, HANG.back);
    },
    reset() { done = 0; },
    /** `near`: Steckt er den Gegenstand ein, nimmt die Hand wieder an sich, was in der Schlaufe hing. */
    at: (near: number): Hang | undefined => (done > 0 ? { hand: smootherstep(done, 0, HANG.there) * (1 - smootherstep(done, HANG.loose, HANG.back)), loop: smootherstep(done, HANG.there, HANG.loose) * near } : undefined),
  };
}
