// Brille: feine, stabile Fassung aus Draht mit Steg, Backen, Bügeln und Nasenpads. Die Gläser stehen genau so weit auseinander wie die
// Augen und mittig davor. Deren Orte kommen aus der Lieferung.
import type { Vector3 } from "three";
import type { SourcePart } from "../kit/import/read.ts";
import { Net } from "../kit/figur/mesh.ts";
import { keyed, mix, smooth, v3, type RGB } from "../kit/figur/shape.ts";
import { rounded } from "./small.ts";

/**
 * Glas: halbe Breite und Höhe, Radius der Ecken, Abstand vor dem Auge, Höhe über dessen Mitte, Drehung nach außen. Im Spiel sieht man ihn
 * von leicht oben, und meist senkt er den Kopf zum Brett: Dann stünde das Auge sonst am oberen Rand.
 */
export const LENS = { w: 0.0245, h: 0.0184, r: 0.0094, ahead: 0.0148, up: 0.0036, wrap: 0.15, lean: -0.05 } as const;
/** Mitte des rechten leuchtenden Auges */
export function eyeOf({ position }: SourcePart): Vector3 {
  const lo = v3(9, 9, 9), hi = v3(-9, -9, -9), p = v3(0, 0, 0);
  for (let i = 0; i < position.length; i += 3) { p.fromArray(position, i); if (p.x > 0) { lo.min(p); hi.max(p); } }
  return lo.lerp(hi, 0.5);
}
/**
 * Ringe des geschliffenen Rands, als Anteil des Umrisses. Mehr vom Glas gibt es nicht: Auch blankes Glas legt einen Hauch Film über das
 * Bild, und vor dem schwarzen Gesicht sah man dann zwei braune Scheiben.
 */
const GRIND = [0.988, 0.974, 0.957, 0.936];
export function buildGlasses(eye: Vector3, paint: { wire: RGB; glass: RGB }): { frame: Net; lenses: Net } {
  const frame = new Net("fassung", paint.wire), lenses = new Net("glaeser", paint.glass), outline = rounded(LENS.w * 2, LENS.h * 2, LENS.r), c = Math.cos(LENS.wrap), s = Math.sin(LENS.wrap);
  for (const sign of [1, -1]) {
    /** Punkt auf dem Glas, `x` nach außen, `y` nach oben, leicht gewölbt */
    const on = (x: number, y: number, z = 0) => { const dome = 0.0022 * (1 - (x / LENS.w) ** 2) * (1 - (y / LENS.h) ** 2) - (x / LENS.w) ** 2 * 0.0008 + z + y * LENS.lean, p = v3(eye.x + x * c + dome * s, eye.y + LENS.up + y, eye.z + LENS.ahead - x * s + dome * c); return p.setX(p.x * sign); };
    const loop = (t: number) => { const [x, y] = outline(sign > 0 ? t : 1 - t); return on(x, y * (1 - 0.05 * (x / LENS.w) * Math.sign(-y))); };
    frame.tube(52, 6, loop, () => 0.00115, { length: 0.135, up: v3(0, 0, 1) });
    // Der Rand biegt weg und fängt einen schmalen Glanz (`wear` 1), nach innen läuft er aus
    lenses.grid(48, 3, (u, v) => { const [x, y] = outline(sign > 0 ? -u : u), k = GRIND[Math.round(v * 3)]!; return on(x * k, y * k, -0.0016 * smooth(0.93, 1, k)); }, { closed: true, wear: (_, v) => smooth(0.9, 0.2, v) });
    // Backe und Bügel über das Ohr
    const hinge = on(LENS.w + 0.0006, LENS.h * 0.42), way = [hinge.clone(), v3(sign * 0.0835, eye.y + 0.0085, 0.0735), v3(sign * 0.101, eye.y + 0.0092, 0.0495), v3(sign * 0.1135, eye.y + 0.0088, 0.0205), v3(sign * 0.1205, eye.y + 0.0072, -0.0065), v3(sign * 0.1195, eye.y - 0.0055, -0.0245), v3(sign * 0.1155, eye.y - 0.0195, -0.0315)];
    const axis = (k: 0 | 1 | 2) => keyed(way.map((p, i) => [i / (way.length - 1), p.getComponent(k)] as const)), [px, py, pz] = [axis(0), axis(1), axis(2)];
    frame.tube(30, 6, (t) => v3(px(t), py(t), pz(t)), (t) => 0.00125 + 0.0007 * smooth(0.14, 0.02, t) + 0.0006 * smooth(0.72, 0.9, t), { length: 0.15 });
    // Nasenpad an einem kleinen Bogen
    const pad = v3(sign * 0.0142, eye.y - 0.0055, eye.z + 0.0185), from = on(-LENS.w, -0.002);
    frame.tube(8, 5, (t) => from.clone().lerp(pad, t).add(v3(0, 0, -0.0035 * Math.sin(Math.PI * t))), () => 0.0006, { length: 0.012 });
    frame.grid(10, 5, (u, v) => { const a = u * Math.PI * 2, b = v * Math.PI; return pad.clone().add(v3(Math.cos(a) * Math.sin(b) * 0.0011, Math.cos(b) * 0.0042, -Math.sin(a) * Math.sin(b) * 0.0023)); }, { closed: true });
  }
  // Steg im flachen Bogen, frei über der Nase
  const inner = LENS.w * c, half = eye.x - inner;
  frame.tube(22, 6, (t) => { const k = t * 2 - 1; return v3(k * half, eye.y + LENS.up + mix(0.0088, 0.0048, k * k), eye.z + LENS.ahead + LENS.w * s + 0.0125 * (1 - k * k)); }, (t) => 0.00115 + 0.0003 * Math.sin(Math.PI * t), { length: 0.05 });
  return { frame, lenses };
}
