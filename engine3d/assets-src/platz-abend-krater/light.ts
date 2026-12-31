// Gerechnetes Licht für Gemaltes am Abendplatz, wie `platz-ring/daylight.ts` am alten Platz: Je Ecke sammelt der Bau, was sie sieht, also
// Himmel, Nachbarn und die Sonne mit weichem Schatten. Darüber legt sich Dunst. Die Töne sagt ein `Daylight`,
// Vorgabe ist der Abend aus `platz-abend-himmel/tones.ts`, der Morgen steht in dawn.ts. Die Richtung der Sonne ist immer dieselbe.
import { type BufferGeometry, Vector3 } from "three";
import type { Bvh } from "../kit/bvh.ts";
import type { V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { bytes, hazeAt, LIGHT, mix, SHADE, skyAt, SUN } from "../platz-abend-himmel/tones.ts";
import { clamp, smooth } from "../platz-huelle/plan.ts";

/** Von hier aus ist gemalt: mitten zwischen den Kameras */
export const EYE: V3 = [6, 1.4, 9];
const RAYS = 26, FAR = 60;
/** Gleichmäßig verteilte Richtungen um +Z, dichter zur Mitte. Alle Ecken nehmen dieselben, so rauscht nichts. */
const FAN: readonly V3[] = Array.from({ length: RAYS }, (_, i) => { const r = Math.sqrt((i + 0.5) / RAYS), a = i * 2.39996; return [r * Math.cos(a), r * Math.sin(a), Math.sqrt(1 - r * r)]; });
/** Die Sonne ist eine Scheibe: Weiter weg vom Stein wird der Rand des Schattens weicher. */
const DISC: readonly V3[] = [[0, 0], [0.016, 0.004], [-0.016, -0.004], [0.006, -0.014], [-0.006, 0.014]].map(([x, y]) => [SUN[0] + x!, SUN[1] + y!, SUN[2]]);
type Rgb = [number, number, number];
const add = (to: Rgb, c: V3, k: number) => { to[0] += c[0] * k; to[1] += c[1] * k; to[2] += c[2] * k; };
/** Töne einer Tageszeit, alles linear */
export type Daylight = {
  sky(way: V3): V3; /** Dunst */ haze(way: V3): V3; /** Direkte Sonne: Farbe mal Stärke */ sun: V3; /** Anteil des Himmels im Rücken der Kamera */ shade: V3;
  /** Nachbarn im Schatten */ neighbour: V3; /** Abglanz der Bruchwand unter der Bank */ bank: V3;
};
export const EVENING: Daylight = { sky: skyAt, haze: hazeAt, sun: LIGHT, shade: SHADE, neighbour: [0.03, 0.012, 0.007], bank: [0.34, 0.132, 0.07] };

function around(o: Vector3, n: Vector3, solid: Bvh, { sky: skyOf, shade, neighbour }: Daylight): Rgb {
  const side = new Vector3(Math.abs(n.y) > 0.9 ? 1 : 0, Math.abs(n.y) > 0.9 ? 0 : 1, 0).cross(n).normalize(), up = n.clone().cross(side), d = new Vector3(), sum: Rgb = [0, 0, 0];
  for (const [a, b, c] of FAN) {
    d.set(0, 0, 0).addScaledVector(side, a).addScaledVector(up, b).addScaledVector(n, c);
    if (d.y < 0 || solid.hit(o.x, o.y, o.z, d.x, d.y, d.z, FAR)) { add(sum, neighbour, 1 / RAYS); continue; }
    // Im Rücken der Kamera ist es schon Nacht.
    const sky = skyOf([d.x, d.y, d.z]), k = smooth(-0.5, 0.6, d.z);
    add(sum, [sky[0] * (1 + (shade[0] - 1) * k), sky[1] * (1 + (shade[1] - 1) * k), sky[2] * (1 + (shade[2] - 1) * k)], 1 / RAYS);
  }
  return sum;
}
/** Die Bruchwand unter der Bank steht in der vollen Sonne und wirft ihr Licht zurück in die Tiefe. Nur so haben die Wände gegenüber Zeichnung. */
const BANK: V3 = [-6, -1.2, 0];
function fromBank(o: Vector3, n: Vector3, solid: Bvh): number {
  const d = new Vector3(...BANK).sub(o), far = d.length(), face = Math.max(0, n.dot(d.divideScalar(far)));
  return face && !solid.hit(o.x, o.y, o.z, d.x, d.y, d.z, far - 1) ? face ** 2.2 * smooth(55, 12, far) : 0;
}
/** Anteil der Sonne, 0 bis 1. Asche wirft auch flaches Licht nach vorn, auf die Kamera zu, sonst bliebe der ebene Boden dunkel. */
const sunAt = (o: Vector3, n: Vector3, solid: Bvh): number => { const face = smooth(-0.07, 0.3, n.x * SUN[0] + n.y * SUN[1] + n.z * SUN[2]); return face ? (face * DISC.filter(([x, y, z]) => !solid.hit(o.x, o.y, o.z, x, y, z, FAR)).length) / DISC.length : 0; };

/** Stoff: `albedo` gibt es matt zurück, `gloss` spiegelt den Himmel */
export type Stuff = { albedo: V3; gloss?: V3 };
export type Air = { /** Dunst je Meter ab `from` */ thick: number; from: number; /** zusätzlich in der Tiefe */ pool(y: number): number };
/** Eine Fassung desselben Netzes je Stoff, mit fertigen Farben. Abnutzung, Schmutz und Ton kommen aus der bisherigen Vertexfarbe, A bleibt die Rauheit. */
export function lightUp(g: BufferGeometry, solid: Bvh, noise: Kit["noise"], stuffs: readonly Stuff[], air: Air, day: Daylight = EVENING): BufferGeometry[] {
  const out = stuffs.map(() => g.clone()), p = g.attributes.position!, normal = g.attributes.normal!, own = g.attributes.color!, rough = g.userData.rough as number[], o = new Vector3(), n = new Vector3(), eye = new Vector3(...EYE), way = new Vector3();
  for (let i = 0; i < p.count; i++) {
    n.fromBufferAttribute(normal, i); o.fromBufferAttribute(p, i).addScaledVector(n, 0.03);
    const [wear, dirt, tone] = [own.getY(i), own.getZ(i), own.getW(i)], light = around(o, n, solid, day), sun = sunAt(o, n, solid), open = clamp(light[0] / 0.3);
    add(light, day.bank, fromBank(o, n, solid)); add(light, day.sun, sun);
    const far = way.copy(o).sub(eye).length(), look: V3 = [way.x / far, way.y / far, way.z / far], veil = 1 - Math.exp(-Math.max(0, far - air.from) * air.thick - air.pool(o.y)), fog = day.haze(look);
    const grain = (1 + 0.6 * (tone * 2 - 1)) * (1 - 0.5 * dirt) * (1 + 0.5 * wear) * (0.84 + 0.32 * noise(o.x * 1.1, o.y * 1.1, o.z * 1.1)), back = 2 * (look[0] * n.x + look[1] * n.y + look[2] * n.z), mirror = day.sky([look[0] - back * n.x, look[1] - back * n.y, look[2] - back * n.z]);
    stuffs.forEach(({ albedo, gloss = [0, 0, 0] }, k) => {
      const lit = albedo.map((v, c) => (v * light[c]! + gloss[c]! * mirror[c]! * (0.25 + 0.75 * open)) * grain) as unknown as V3;
      out[k]!.attributes.color!.setXYZW(i, ...(bytes(mix(lit, fog, veil)).map((v) => v / 255) as unknown as Rgb), rough[i]!);
    });
  }
  for (const one of out) one.userData.painted = true;
  return out;
}
