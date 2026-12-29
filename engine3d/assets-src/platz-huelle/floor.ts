// Der Boden aus der Nähe: Beim Betreten sieht man sechs Sekunden lang nur ihn. Die Platten im Tor und davor bekommen feine Maschen, damit
// das Tageslicht an einer Kante aufhört, dazu Spuren von Jahrhunderten: blank gelaufene Mitte, feine Risse, Staub am Rand, vor dem Tor Halme in den Fugen.
import type { BufferGeometry } from "three";
import { mix, Painting, rgb } from "../aussicht-korridor/brush.ts";
import type { V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import type { Look, Masonry } from "../platz-ring/masonry.ts";
import { clamp, MID, RING_Z, smooth } from "./plan.ts";

type Noise = (x: number, y: number, z: number) => number;
/** Halbe Breite des Gangs, Fugen alle 1,2 m */
const HALF = 2.3, ROW = 1.2;
/** Ab hier wächst kein Halm mehr: Im hellen Tor sind sie schmaler als ein Bildpunkt und flimmern als weiße Punkte. */
export const BARE = RING_Z - 1;
/** Wo die meisten gehen: schmal im Tor, dahinter weiter */
const path = (x: number, z: number) => smooth(1.5 + 2.5 * smooth(RING_Z, 9, z), 0.35, Math.abs(x - MID));

/** Oberseite einer Platte, x0, z0, x1, z1. Im Tor so fein, dass die Lichtkante scharf bleibt. */
export function slab(floor: Masonry, noise: Noise, [x0, z0, x1, z1]: readonly [number, number, number, number], y: number, { tone = 0, dirt = 0, wear = 0 }: Look): void {
  const step = z1 > 17 && z0 < 21 ? 0.08 : 0.3, nx = Math.max(1, Math.round((x1 - x0) / step)), nz = Math.max(1, Math.round((z1 - z0) / step));
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const a = x0 + ((x1 - x0) * i) / nx, b = x0 + ((x1 - x0) * (i + 1)) / nx, c = z0 + ((z1 - z0) * j) / nz, d = z0 + ((z1 - z0) * (j + 1)) / nz;
    const look = (x: number, z: number): Look => { const worn = path(x, z) * (0.75 + 0.5 * noise(x * 1.1, z * 0.5, 3)), dust = smooth(0.45, 0.75, noise(x * 1.6, z * 1.6, 7)) * (1 - path(x, z)); return { tone: clamp(tone + 0.4 * worn - 0.12, -1, 1), wear: clamp(wear + 0.3 * worn), dirt: clamp(dirt * (1 - worn) + 0.5 * dust) }; };
    floor.sheet([[a, y, c], [b, y, c], [b, y, d], [a, y, d]], [look(a, c), look(b, c), look(b, d), look(a, d)]);
  }
}

/** Feine Risse als schwarze Linien und trockene Halme in den Fugen */
export function tracesOf(kit: Kit, [from, to]: readonly [number, number]): { cracks: BufferGeometry; straw: BufferGeometry } {
  const roll = kit.rng("spuren"), dark = new Painting(), straw: BufferGeometry[] = [];
  const line = (x: number, z: number, way: number, long: number, wide: number) => {
    let [px, pz, turn] = [x, z, way];
    for (let i = 0, many = Math.round(long / 0.09); i < many; i++) {
      if (roll() < 0.6) turn = way + (roll() - 0.5) * 1.1;
      const s = 0.06 + 0.06 * roll(), qx = px + Math.cos(turn) * s, qz = pz + Math.sin(turn) * s, w = wide * (1 - i / many) * (0.6 + 0.8 * roll()) + 0.0012, nx = -Math.sin(turn) * w, nz = Math.cos(turn) * w, y = 0.0015;
      dark.poly([[px - nx, y, pz - nz], [px + nx, y, pz + nz], [qx + nx, y, qz + nz], [qx - nx, y, qz - nz]] as V3[], mix(rgb(0x0b0d13), rgb(0x1c212c), i / many));
      if (roll() < 0.05 && long > 0.5) line(qx, qz, turn + (roll() < 0.5 ? -0.8 : 0.8), long * 0.45, wide * 0.6);
      [px, pz] = [qx, qz];
    }
  };
  for (let i = 0; i < 14; i++) line(from + 0.7 + (to - from - 1.4) * roll(), 10 + 11 * roll(), roll() * 7, 0.3 + 0.6 * roll(), 0.0025 + 0.003 * roll());
  // Büschel nur am Rand des Wegs: In der Mitte zertritt sie jeder.
  for (let i = 0; i < 46; i++) {
    const side = roll() < 0.5 ? -1 : 1, x = MID + side * (0.85 + (HALF - 0.95) * roll() ** 0.7), z = 0.35 + ROW * (8 + Math.floor(roll() * 9)) - 0.003, many = 3 + Math.floor(roll() * 5);
    for (let k = 0; k < many; k++) {
      const a = roll() * 7, lean = 0.3 + 0.9 * roll(), long = 0.05 + 0.11 * roll(), at = x + (roll() - 0.5) * 0.12, tip = (t: number): V3 => [at + Math.cos(a) * lean * long * t * t, -0.02 + long * t * (1 - 0.35 * lean * t), z + Math.sin(a) * lean * long * t * t];
      const tone = -0.5 + roll() * 0.7;
      if (z < BARE) straw.push(kit.paint(kit.tube([tip(0), tip(0.5), tip(1)], 0.0022, { radial: 3 }), { tone }));
    }
  }
  return { cracks: dark.done(), straw: kit.merge(straw) };
}
