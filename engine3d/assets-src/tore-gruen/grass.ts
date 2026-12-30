// Gras und Moos im Hof der Tore: Büschel am Mauerfuß und am Prellstein, einzelne in den Fugen neben der Gasse, dazwischen Moos.
import { type BufferGeometry, Vector3 } from "three";
import type { Kit, V2, V3 } from "../kit/index.ts";
import { PUDDLES, YARD } from "../tore-huelle/plan.ts";
import { BOLLARD, offLane } from "../tore-schnee/heights.ts";
import { DEEP, Greens, type Layers, LEAF, LIT, mix, RIM, SHADE } from "./leaf.ts";
import { light } from "./light.ts";

/** Moos ist brauner als Laub: Zwischen gelben Steinen wirkte reines Grün wie Smaragd. */
const MOSS = [[40, 38, 19], [68, 67, 30]] as const;
/** Büschel: Ort und Höhe */
export type Tuft = { readonly x: number; readonly z: number; readonly high: number };
/** Rinne und Fuß des Rads: Links von hier rollt es. */
const WHEEL_END = 9.75;
const wet = (x: number, z: number): boolean => PUDDLES.some(([px, pz, rx, rz]) => ((x - px) / rx) ** 2 + ((z - pz) / rz) ** 2 < 1.6);

/** Alle Büschel, dicht an den Mauern und spärlich im Pflaster. In der Gasse steht keins. */
export function tufts(kit: Pick<Kit, "rng" | "noise">): Tuft[] {
  const random = kit.rng("gras"), out: Tuft[] = [];
  const add = (x: number, z: number, high: number, share: number) => { if (random() < share * (0.35 + 1.3 * kit.noise(x * 0.8, z * 0.8, 4, 9)) && offLane(x, z) > 0.12 && !wet(x, z)) out.push({ x, z, high: high * (0.65 + 0.6 * random()) }); };
  // Mauerfüße: links, rechts, Torwand rechts vom Rad
  for (let z = 0.75; z < 9.6; z += 0.13) { add(0.06 + 0.16 * random(), z, 0.24, 0.62); add(YARD.w - 0.06 - 0.16 * random(), z, 0.24, 0.62); }
  for (let x = WHEEL_END; x < 13.8; x += 0.12) if (Math.abs(x - 12.4) > 0.7) add(x, 0.62 + 0.1 * random(), 0.17, 0.5);
  for (let a = 0; a < 6.2; a += 0.3) add(BOLLARD.x + Math.cos(a) * 0.27, BOLLARD.z + Math.sin(a) * 0.27, 0.17, 0.85);
  // Fugen neben der Gasse, nach außen dichter
  for (let i = 0; i < 520; i++) { const [x, z]: V2 = [0.3 + 13.4 * random(), 0.75 + 8.6 * random()]; add(x, z, 0.11, 0.34 * Math.min(1, offLane(x, z) / 1.6)); }
  return out;
}

export function grass(kit: Kit, { base, sun }: Layers): void {
  const random = kit.rng("halme");
  for (const { x, z, high } of tufts(kit)) {
    const many = Math.round(5 + 22 * high), lit = light(x, 0, z);
    for (let i = 0; i < many; i++) {
      const a = 6.283 * random(), far = high * (0.15 + 0.5 * random()), tall = high * (0.55 + 0.5 * random()), foot: V3 = [x + Math.cos(a) * 0.035, -0.02, z + Math.sin(a) * 0.035], own = random(), wide = 0.02 + 0.012 * random(), lean = new Vector3(Math.cos(a) * far, tall, Math.sin(a) * far), body = mix(SHADE, mix(LEAF, LIT, own), 0.35 + 0.65 * lit * own);
      // Jeder dritte Halm steht nur bei offenem Tor da, im Licht.
      if (i % 3) base.blade(foot, lean, wide, [DEEP, mix(DEEP, SHADE, 0.6), mix(SHADE, LEAF, 0.7 * own)]);
      else sun.blade(foot, lean, wide, [DEEP, mix(body, DEEP, 0.3), mix(body, RIM, 0.12 + 0.4 * random() ** 2)]);
    }
  }
}

/** Höhe des Mooses an einer Stelle. Es füllt nur die Fugen: Über den Steinen läse es sich als grüne Pfütze. In der Gasse fehlt es. */
export function mossAt(x: number, z: number, noise: Kit["noise"]): number {
  const off = Math.min(1, offLane(x, z) / 0.9), patchy = noise(x * 1.1, z * 1.1, 3, 3) - 0.5;
  return wet(x, z) ? -0.09 : Math.min(-0.022, -0.075 + 0.045 * off + 0.06 * patchy * off);
}
export function moss(kit: Kit): BufferGeometry {
  const out = new Greens(0.8), step = 0.14, from = 0.66, nx = Math.round(YARD.w / step), nz = Math.round((9.9 - from) / step);
  const corner = (i: number, k: number): Vector3 => { const [x, z] = [Math.min(YARD.w, i * step), from + k * step]; return new Vector3(x, mossAt(x, z, kit.noise), z); };
  const tone = ({ x, y, z }: Vector3) => mix(DEEP, mix(MOSS[0], MOSS[1], kit.noise(x * 3, z * 3, 1, 2)), Math.min(1, Math.max(0.15, (y + 0.06) / 0.035)));
  for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) {
    const c = [corner(i, k), corner(i, k + 1), corner(i + 1, k + 1), corner(i + 1, k)];
    if (Math.max(...c.map((p) => p.y)) > -0.045) out.fan(c, c.map(tone));
  }
  return out.done();
}
