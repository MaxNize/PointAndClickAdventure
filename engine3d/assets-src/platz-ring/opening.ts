// Öffnungen der Joche. Mauer und Himmel lesen dieselben Maße: Was hier offen ist, bekommt dahinter ein Stück Himmel.
import { STOREYS } from "../aussicht-korridor/arenaPlan.ts";
import { type Bay, GATE } from "../platz-huelle/plan.ts";

export type Opening = { half: number; spring: number; point: number; blind: boolean };
/** Bogen im Geschoss `k`. In der Mauer im Rücken ist das untere Geschoss zu, außer im Tor. */
export function opening(b: Bay, k: number): Opening {
  const st = STOREYS[k]!, gate = b === GATE && k === 0, half = gate ? 2.2 : Math.min(st.half, b.side - (b.wing ? 0.78 : 0.95));
  return { half, spring: gate ? 3.1 : st.spring + (b.wing ? 0.75 : 0), point: st.point + (b.wing ? 0.12 : 0), blind: !b.wing && !k && !gate };
}
/** Steht der Bogen ganz, sodass Himmel darin zu sehen ist? */
export const shows = (b: Bay, k: number): boolean => b.stand - k > 0.97 && !opening(b, k).blind;
