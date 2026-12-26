// Brandfleck auf dem Vorführtisch: Etwas Heißes ist ausgelaufen. Mehrere Lachen laufen ineinander, der Rand franst entlang der
// Faser aus, innen ist das Holz verkohlt und der Länge nach gerissen, außen nur braun gezogen.
import { noise } from "../kit/paint.ts";
import type { V2 } from "../kit/index.ts";
import { type Mark, smooth } from "../pruefungstisch/spuren.ts";

/** `coal`: 1 im verkohlten Kern, 0 davor. Der Kern wird ein eigenes Stück aus schwarzem Stoff, denn Eiche bleibt in der Sonne auch dunkel getönt hell. */
export type Brand = Mark & { coal: (x: number, z: number) => number; /** Abstand zum Kern: 1 ist sein Rand, ab 1,9 ist das Holz heil */ reach: (x: number, z: number) => number };
/** `drift` in Grad: wohin die Lache lief. `seed` bestimmt Zahl, Lage und Größe der Ausläufer. */
export function brand(at: V2, r: number, { seed = 0, long = 1.3, drift = 0 } = {}): Brand {
  const some = (k: number) => { const v = Math.sin(seed * 91.7 + k * 47.3) * 43758.5; return v - Math.floor(v); };
  const pools = [[0, 0, 1], ...Array.from({ length: 2 + Math.floor(some(1) * 3) }, (_, i) => {
    const a = ((drift + (some(i + 2) - 0.5) * 210) * Math.PI) / 180, far = 0.55 + 0.75 * some(i + 9);
    return [Math.cos(a) * far, -Math.sin(a) * far, 0.22 + 0.42 * some(i + 17)];
  })] as [number, number, number][];
  const box = [at[0] - r * 2.7 * long, at[1] - r * 2.7, at[0] + r * 2.7 * long, at[1] + r * 2.7] as const;
  const reach = (x: number, z: number): number => {
    if (x < box[0] || z < box[1] || x > box[2] || z > box[3]) return 9;
    // Verbogenes Maß: große Buchten, dazu Fransen, die in der Faser viel weiter reichen als quer
    const u = (x - at[0]) / (r * long) + 0.7 * (noise(x * 26, z * 26, seed) - 0.5) + 0.42 * (noise(x * 30, z * 210, seed + 1) - 0.5), v = (z - at[1]) / r + 0.7 * (noise(x * 26, z * 26, seed + 2) - 0.5);
    return Math.min(...pools.map(([px, pz, size]) => (Math.hypot(u - px, v - pz) - size) / Math.max(0.5, size) + 1));
  };
  const coal = (x: number, z: number): number => 1 - smooth(0.78, 1.02, reach(x, z));
  return { box, coal, reach, at(x, z, s) {
    const t = reach(x, z);
    if (t > 1.9) return;
    const char = coal(x, z), brown = (1 - smooth(0.95, 1.85, t)) * (0.7 + 0.6 * noise(x * 14, z * 160, seed + 3));
    const pull = (k: number, tone: number, dirt: number, wear: number) => { const q = Math.min(1, Math.max(0, k)); s.tone += (tone - s.tone) * q; s.dirt += (dirt - s.dirt) * q; s.wear += (wear - s.wear) * q; };
    pull(brown * 0.9, -0.85, 0.6, 0.02);
    if (char <= 0) return;
    pull(char, -1, 0.95, 0);
    // Risse folgen der Faser und reißen ab, dazwischen beult sich die Kohle. Asche hält sich nur in wenigen Mulden
    const crack = 1 - smooth(0.02, 0.09, Math.abs(noise(x * 24, z * 118, seed + 5) - 0.5)), ash = smooth(0.66, 0.8, noise(x * 48, z * 70, seed + 7));
    s.h -= char * (0.0009 + 0.0014 * noise(x * 40, z * 60, seed + 4) + 0.0016 * crack);
    pull(char * ash * 0.5, -0.25, 0.4, 0.32);
  } };
}
