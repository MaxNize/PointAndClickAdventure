// Zeitlicher Ablauf der Schattenbilder (FA-E-79), reine Rechnung ohne Grafik: Licht auf der Wand an und aus, Überblenden von Bild zu Bild,
// Gold steigt auf, goldene Figuren zeigen kurz ihre eigene Farbe. Schaltet jemand schnell weiter, endet erst die laufende Blende, nichts springt.
import type { Want } from "./layout.ts";

/** Sekunden: Licht an oder aus, Bild zu Bild, eigene Farbe kommen und gehen, Gold steigt auf, ein neues Bild kommt zur Ruhe */
export const TIMES = { light: 0.9, blend: 0.8, own: 0.6, fill: 3.5, arrive: 1.4 } as const;
/** So lange (s) nach dem Überblenden und dem Gold zeigt sich die eigene Farbe */
export const OWN: readonly [from: number, to: number] = [0.9, 2.6];

/** `before` und `now`: Bilder, zwischen denen geblendet wird. `own`: die eigenen Farben zu `now` */
export type Slot = "before" | "now" | "own";
/** `last`: das Bild davor, nach einer Pause im Dunkeln keines */
export type Paint = (slot: Slot, want: Want, last?: Want) => void;
type Options = { /** Was ein Bild vom anderen unterscheidet */ keyOf?: (want: Want) => string; /** Steigt in diesem Bild Gold auf? */ rises?: (want: Want, last: Want | undefined) => boolean; /** Ist das Bild gezeichnet? Bis dahin bleibt das alte stehen oder das Licht aus. */ ready?: (want: Want, last?: Want) => boolean };

const towards = (x: number, to: number, by: number) => (x < to ? Math.min(to, x + by) : Math.max(to, x - by));
const hasOwnColor = ({ figures }: Want) => figures.some((f) => f.own);

export function createBlend(paint: Paint, { keyOf = (want) => JSON.stringify(want.figures), rises = () => false, ready = () => true }: Options = {}) {
  let shown: { key: string; want: Want } | undefined, light = 0, blend = 1, own = 0, age = 0, fill = 1, arrive = 1, fillBefore = 1, arriveBefore = 1;
  const show = (key: string, want: Want, last?: Want) => {
    shown = { key, want }; age = arrive = 0; fill = rises(want, last) ? 0 : 1;
    paint("now", want, last);
    if (hasOwnColor(want)) paint("own", want, last);
  };
  /** Bringt `want` an die Wand: im Dunkeln sofort, sonst mit einer Blende, sobald die laufende und die eigenen Farben vorbei sind */
  const bring = (key: string, want: Want) => {
    if (!shown || light === 0) {
      blend = 1; own = 0;
      if (ready(want)) show(key, want); else shown = undefined;
      return;
    }
    if (key === shown.key || blend < 1 || own > 0) return;
    const last = shown.want;
    if (!ready(want, last)) return;
    paint("before", last);
    blend = 0; fillBefore = fill; arriveBefore = arrive;
    show(key, want, last);
  };
  /** Zeigen die goldenen Figuren gerade ihre eigene Farbe? */
  const glimpse = (key: string | undefined) => shown !== undefined && (key === undefined || key === shown.key) && hasOwnColor(shown.want) && age > OWN[0] && age < OWN[1];
  /** Eins nach dem anderen: überblenden, Gold aufsteigen lassen, dann zählt die Zeit bis zur eigenen Farbe */
  const advance = (dt: number) => {
    arrive = towards(arrive, 1, dt / TIMES.arrive);
    if (blend < 1) blend = towards(blend, 1, dt / TIMES.blend);
    else if (fill < 1) fill = towards(fill, 1, dt / TIMES.fill);
    else age += dt;
  };
  return {
    /** Licht sofort aus, ohne auszulaufen */
    cut() { light = 0; },
    /** Licht auf der Wand, Anteil von `now` gegen `before`, Anteil der eigenen Farben, je 0 bis 1 */
    get light() { return light; }, /** Das Bild an der Wand */ get shown() { return shown?.want; }, get blend() { return blend; }, get own() { return own; },
    /** Wie weit das Gold gestiegen und das Bild zur Ruhe gekommen ist, je 0 bis 1. `…Before`: Das alte Bild behält seinen Stand. */
    get fill() { return fill; }, get arrive() { return arrive; }, get fillBefore() { return fillBefore; }, get arriveBefore() { return arriveBefore; },
    /** `want`: was zu sehen sein soll, `undefined`: Die Folge ist vorbei */
    update(dt: number, want: Want | undefined) {
      const key = want && keyOf(want);
      if (want && key !== undefined) bring(key, want);
      light = towards(light, want && shown ? 1 : 0, dt / TIMES.light);
      advance(dt);
      own = towards(own, glimpse(key) ? 1 : 0, dt / TIMES.own);
    },
  };
}
export type Blend = ReturnType<typeof createBlend>;
