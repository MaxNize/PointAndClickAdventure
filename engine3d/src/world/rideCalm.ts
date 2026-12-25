// Türfahrt, die an der `einfahrt` eines Raums endet: Dort zeigt sich der Raum zum ersten Mal ganz, also nimmt sich die Kamera Zeit.
// Hinter der Tür fährt sie genau denselben Weg, nur langsamer, wenn ihr Blick sonst zu schnell drehte. Die Spielfigur geht wie immer.
// Müsste sie fast umkehren, zöge dabei sekundenlang nur Wand vorbei: Dann rollt sie aus, blickt dabei in den Raum und schneidet.
import type { Vector3 } from "three";
import { calmArrival, swing } from "./rideCut.ts";
import type { TransitPlan } from "./transitPath.ts";

/** So schnell (Grad je s) darf der Blick hinter der Tür höchstens drehen. */
export const CALM_LOOK = 45;
/** So viel länger (s) darf die Fahrt dafür höchstens dauern. Reicht das nicht, schneidet sie. */
export const MOST = 2.5;
/** In dieser Zeit (s) hinter der Tür wird sie langsamer. Der Blick dreht dann noch kaum. */
const EASE = 0.5;

/** `cuts`: Im neuen Raum wartet eine Szene, die mit einem Schnitt beginnt (rideCut.ts). `middle`: Mitte des neuen Raums auf dem Boden. Müsste die Kamera fast umkehren, blickt sie beim Ausrollen dorthin. */
export function calmExit(plan: TransitPlan, figures: readonly Vector3[] = [], { cuts = false, middle }: { cuts?: boolean; middle?: Vector3 } = {}): TransitPlan {
  const { outDoor, duration, leaves, ahead } = plan, rest = duration - outDoor, rate = CALM_LOOK / swing(plan), back = rate < rest / (rest + MOST);
  if (cuts || back) return calmArrival(plan, figures, back ? middle : undefined);
  if (rate >= 1) return plan;
  /** Weiche Rampe von 0 auf Steigung 1 */
  const ramp = (x: number) => (x < 1 ? x ** 3 - x ** 4 / 2 : x - 0.5);
  /** Zeit im Plan nach `t` Sekunden Fahrt */
  const planned = (t: number) => (t < outDoor ? t : t - (1 - rate) * EASE * ramp((t - outDoor) / EASE));
  /** Umgekehrt: wann der Plan so weit ist */
  const reached = (at: number) => { let t = at; for (let i = 0; i < 40; i++) t += at - planned(t); return t; };
  const end = reached(duration), goes = reached(leaves);
  return {
    ...plan, duration: end, extra: end - duration, leaves: goes,
    camera: (t) => plan.camera(planned(t)),
    door: (t) => plan.door(planned(t)),
    // An ihren Platz tritt sie erst, wenn die Kamera vorbei ist, dann im gewohnten Schritt. Geht sie voraus, wird sie mit der Kamera langsamer:
    // Sonst kreuzte sie deren Weg zu einer Zeit, mit der er nicht gerechnet ist.
    walker: (t) => plan.walker(ahead ? planned(t) : t < goes ? Math.min(t, leaves) : leaves + t - goes),
  };
}
/** Tempo nach einem Klick: Von Anfang an beschleunigt, dauert jede Fahrt halb so lange wie eine ohne `extra`. */
export const hurried = ({ duration, extra = 0 }: TransitPlan) => (2 * duration) / (duration - extra);
