// Zeitlicher Ablauf der Schattenbilder (FA-E-79), reine Rechnung ohne Grafik: Licht auf der Wand an und aus, Überblenden von Bild zu Bild,
// goldene Figuren zeigen kurz ihre eigene Farbe. Schaltet jemand schnell weiter, endet erst die laufende Blende, nichts springt.
import type { Shadow } from "@engine/core/epilogs/epilog.ts";

/** Sekunden: Licht an oder aus, Bild zu Bild, eigene Farbe kommen und gehen */
export const TIMES = { light: 0.9, blend: 0.8, own: 0.6 } as const;
/** So lange (s) nach dem Überblenden zeigt sich die eigene Farbe */
export const OWN: readonly [from: number, to: number] = [0.9, 2.6];

/** `before` und `now`: Bilder, zwischen denen geblendet wird. `own`: `now` in eigenen Farben */
export type Slot = "before" | "now" | "own";
export type Paint = (slot: Slot, figures: readonly Shadow[]) => void;

const towards = (x: number, to: number, by: number) => (x < to ? Math.min(to, x + by) : Math.max(to, x - by));
const hasOwnColor = (figures: readonly Shadow[]) => figures.some((f) => f.own);

export function createBlend(paint: Paint) {
  let shown: { key: string; figures: readonly Shadow[] } | undefined, light = 0, blend = 1, own = 0, age = 0;
  const show = (key: string, figures: readonly Shadow[]) => {
    shown = { key, figures }; age = 0;
    paint("now", figures);
    if (hasOwnColor(figures)) paint("own", figures.map((f) => (f.own ? f : { ...f, own: false })));
  };
  /** Bringt `figures` an die Wand: im Dunkeln sofort, sonst mit einer Blende, sobald die laufende und die eigenen Farben vorbei sind */
  const bring = (key: string, figures: readonly Shadow[]) => {
    if (!shown || light === 0) { blend = 1; own = 0; return show(key, figures); }
    if (key === shown.key || blend < 1 || own > 0) return;
    paint("before", shown.figures);
    blend = 0;
    show(key, figures);
  };
  /** Zeigen die goldenen Figuren gerade ihre eigene Farbe? */
  const glimpse = (key: string | undefined) => shown !== undefined && (key === undefined || key === shown.key) && hasOwnColor(shown.figures) && age > OWN[0] && age < OWN[1];
  return {
    /** Licht auf der Wand, Anteil von `now` gegen `before`, Anteil der eigenen Farben, je 0 bis 1 */
    get light() { return light; }, get blend() { return blend; }, get own() { return own; },
    /** `want`: was zu sehen sein soll, `undefined`: Die Folge ist vorbei */
    update(dt: number, want: readonly Shadow[] | undefined) {
      const key = want && JSON.stringify(want);
      if (want && key !== undefined) bring(key, want);
      light = towards(light, want ? 1 : 0, dt / TIMES.light);
      if (blend < 1) blend = towards(blend, 1, dt / TIMES.blend); else age += dt;
      own = towards(own, glimpse(key) ? 1 : 0, dt / TIMES.own);
    },
  };
}
export type Blend = ReturnType<typeof createBlend>;
