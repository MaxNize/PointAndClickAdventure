// Halterungen: gedrehter Fuß auf dem Ring, eine Schale und vier Klauen, die sich um die Kugel legen. Alle sieben sind gleich gebaut.
import type { BufferGeometry } from "three";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { lift, type Ring } from "./measures.ts";
import { RAD, brass, polar, turn } from "./parts.ts";

const CLAWS = 4;
/** Klaue vom Fuß aus an der Kugel entlang bis zum Reif */
function claw(kit: Kit, r: number, turnBy: number): BufferGeometry[] {
  const path = Array.from({ length: 11 }, (_, i): V3 => { const a = (6 + 82 * (i / 10)) * RAD, q = r + 0.0075; return polar(Math.sin(a) * q, turnBy, -Math.cos(a) * q); });
  const flat: V2[] = [[-0.0095, -0.004], [0, -0.0055], [0.0095, -0.004], [0.0095, 0.004], [0, 0.0055], [-0.0095, 0.004]];
  const knob = turn(kit, [[0, -0.018], [0.008, -0.013], [0.0065, 0.002], [0.0105, 0.012], [0.0075, 0.021], [0, 0.026]], 10);
  return [kit.tube(path, 0, { profile: flat.map(([x, y]): V2 => [y, x]), normal: polar(1, turnBy + 90), taper: (s) => 1.25 - 0.45 * s }), kit.place(knob, { at: polar(r + 0.0095, turnBy) })];
}
/** Halterung um den Ursprung (Mitte der Kugel), der Ring liegt bei z = −`foot`: Fuß, vier Klauen, ein Reif um die Mitte. Leer bleibt ein offener Korb. */
function holder(kit: Kit, r: number, foot: number): BufferGeometry[] {
  const low = -r - 0.013;
  const post = turn(kit, [[0, -foot - 0.012], [0.021, -foot - 0.01], [0.026, -foot], [0.021, -foot + 0.01], [0.011, -foot + 0.018], [0.0095, (low - foot) / 2 - 0.004], [0.016, (low - foot) / 2 + 0.004], [0.0105, low - 0.008], [0.026, low + 0.002], [0.024, low + 0.009], [0, low + 0.011]], 18);
  const hoop = turn(kit, [[r + 0.003, -0.0085], [r + 0.0095, -0.0105], [r + 0.0125, 0], [r + 0.0095, 0.0105], [r + 0.003, 0.0085]], 44);
  return [brass(kit, post, { wear: 0.3 }), brass(kit, hoop, { tone: 0.1, wear: 0.4 }), ...Array.from({ length: CLAWS }, (_, i) => claw(kit, r, 45 + i * 90)).flat().map((g) => brass(kit, g, { tone: 0.05, wear: 0.35, dirt: 0.25 }))];
}
/** Setzt etwas, das um die Kugelmitte gebaut ist, an seinen Platz im Ring. Unten hängende Kugeln stehen auf dem Kopf. */
export const seated = (kit: Kit, ring: Ring, g: BufferGeometry): BufferGeometry => kit.place(kit.place(g, { rotate: ring.side < 0 ? [180, 0, 0] : [0, 0, 0] }), { at: polar(ring.r, ring.at, lift(ring)), rotate: [0, 0, ring.at] });
export const seat = (kit: Kit, ring: Ring): BufferGeometry[] => holder(kit, ring.ball, Math.abs(lift(ring) - ring.z)).map((g) => seated(kit, ring, g));
