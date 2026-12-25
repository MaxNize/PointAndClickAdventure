// Der Himmel hinter dem großen Fenster: eine Bahn vom gelben Dunst über Rot und Violett bis ins Nachtblau mit Sternen. Sie ist
// höher als das Bild. Sinkt sie (`pivot:himmel`), geht die Sonne unter, und die Nacht kommt von oben nach, ohne zweites Bild.
import type { BufferGeometry } from "three";
import type { V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { bend, clamp, heightAt, HORIZON, mix, Painting, rgb, scaleAt, SKY, SUN, type Tone } from "./painting.ts";

/** Meter über dem Horizont → Farbe. In der Dämmerung liegt der Horizont bei `SETTING`. */
const STOPS: readonly (readonly [number, number])[] = [[-14, 0xffdc9c], [0, 0xffcf8a], [1, 0xf4a662], [2.8, 0xd87450], [5.2, 0xb0504a], [7.6, 0x904650], [11.5, 0x643858], [16, 0x443062], [19.5, 0x362c5e], [24, 0x3a2656], [33, 0x2a2048], [50, 0x0e1230]];
/** Ab hier sieht die Standardkamera in keinem Stand mehr hin, nur wer tief steht und nach oben blickt */
export const ABOVE = 19.5;
const CLOUD = 0x7a3a4a, CIRRUS = 0x96506a, LIT = 0xffc888, GLOW = 0xfff0c0, STAR = [15, 30] as const;
/** So weit liegt die Bahn in der Dämmerung unter ihrer Ruhelage. Zu Beginn der Prüfung steht sie darüber (`…-sinkt…` in licht.json). */
export const SETTING = 6.6;
/** Höhe der Bahn in jedem Bild der Landschaft: So tief ist der Himmel gesunken, wenn es zu sehen ist (`licht.json`). */
export const SUNK: readonly number[] = [4.8, 2.9, 2.05, 1.2, 0.75, 0.3, -2, -4.3, -SETTING];
const BASE = heightAt(HORIZON, SKY), SUN_AT = [SUN[0] * scaleAt(SKY), heightAt(SUN[1], SKY)] as const;

export function skyTone(kit: Kit, s: number, y: number): Tone {
  const h = (y - BASE) * 1.05, k = Math.max(1, STOPS.findIndex(([at]) => at > h)), [a, from] = STOPS[k - 1], [b, to] = STOPS[k];
  const tone = mix(rgb(from), rgb(to), (h - a) / (b - a));
  // Lange Wolkenbänder, von unten beleuchtet, oben dünner
  const at = (q: number) => kit.noise(s * 0.11 + 9, q * 0.34, 2), cloud = clamp((at(h) - 0.47) * 3) * clamp(h / 1.1) * clamp((24 - h) / 14);
  const banded = mix(tone, mix(mix(rgb(CLOUD), tone, clamp(h / 20)), rgb(LIT), clamp((at(h) - at(h - 0.9)) * 3.5) * 0.7 * clamp((14 - h) / 9)), cloud * 0.7);
  // Hohe Schleier, die das Abendrot noch erreicht: Aus der Einfahrt gesehen bliebe der Himmel sonst schon bei Sonne nachtblau
  const veil = clamp((kit.noise(s * 0.05 + 3, h * 0.24, 5) - 0.4) * 2.6) * clamp((h - ABOVE) / 3) * clamp((42 - h) / 12);
  return mix(mix(banded, rgb(CIRRUS), veil * 0.55), rgb(GLOW), Math.exp(-Math.hypot((s - SUN_AT[0]) * 0.8, y - SUN_AT[1]) * 0.5) * 0.8);
}

const steps = (from: number, to: number, by: (at: number) => number): number[] => { const out = [from]; while (out.at(-1)! < to) out.push(out.at(-1)! + by(out.at(-1)!)); return out; };

export function sky(kit: Kit): BufferGeometry {
  const p = new Painting(), r = -SKY, xs = steps(-60, 60, (s) => (s > -21 && s < 20 ? 0.75 : 2.5)), ys = steps(-14, 38, (y) => (y < -8 ? 2 : y < 14 ? 0.36 : 1.2));
  const tone = xs.map((s) => ys.map((y) => skyTone(kit, s, y)));
  for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < ys.length - 1; j++) {
    const corners = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]] as const, spots = corners.map(([a, b]): V3 => bend(xs[a], ys[b], r));
    p.poly(spots, (q) => { const [a, b] = corners[spots.indexOf(q)]; return tone[a][b]; });
  }
  stars(kit, p);
  return p.done();
}

/** Je höher, desto heller. Zu Beginn der Prüfung ist über dem Fenster gerade der erste zu ahnen. */
function stars(kit: Kit, p: Painting): void {
  const random = kit.rng("sterne-saal"), r = -SKY - 0.25;
  for (let i = 0; i < 420; i++) {
    const s = -55 + random() * 110, h = STAR[0] + random() * 26, y = BASE + h / 1.05, size = 0.03 + random() ** 4 * 0.09, own = mix(rgb(0xfff0d0), rgb(0x8a8ac0), random());
    p.poly([bend(s - size, y, r), bend(s, y - size, r), bend(s + size, y, r), bend(s, y + size, r)], mix(skyTone(kit, s, y), own, clamp((h - STAR[0]) / (STAR[1] - STAR[0])) * 0.85));
  }
}
