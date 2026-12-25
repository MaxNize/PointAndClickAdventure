// Steinring, Laibung, Flügel mit Kreuz, Scheiben und Bank. Ansicht von innen: x = 0 Fenstermitte, y = 0 Unterkante der
// Öffnung, z = 0 Wandfläche, draußen ist −Z.
import type { BufferGeometry } from "three";
import { finish, type V2, type V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { rim } from "../zimmer-huelle/plaster.ts";
import { capsule, CROSS, WINDOW } from "./measures.ts";
import { SIGNS, sign } from "./signs.ts";

const { width: W, height: H, depth: DEPTH, ring: RING } = WINDOW, R = W / 2, HIGH = H - R;
/** Ebene des Flügels, davor bleibt tiefe Laibung */
const PLANE = -0.24;

/** Laibung: Putz über Mauerwerk, nach außen etwas dunkler und feucht */
export const reveal = (kit: Kit): BufferGeometry =>
  kit.paint(kit.refine(rim(capsule(), [0.002, -0.1, -0.22, -DEPTH]), 0.12), { tone: -0.3, dirt: 0.12, where: ([, y, z]) => Math.min(1, -z * 1.6 + Math.max(0, 0.3 - y)) });

/** Ort auf dem Umriss: `t` 0 bis 1 gegen den Uhrzeigersinn ab links unten am Halbkreis. Liefert Punkt und Richtung nach außen. */
function around(t: number): { at: V2; out: V2 } {
  const half = Math.PI * R, side = HIGH - R, total = 2 * half + 2 * side, s = t * total;
  const on = (cy: number, a: number) => ({ at: [Math.cos(a) * R, cy + Math.sin(a) * R] as V2, out: [Math.cos(a), Math.sin(a)] as V2 });
  if (s < half) return on(R, Math.PI + s / R);
  if (s < half + side) return { at: [R, R + s - half], out: [1, 0] };
  if (s < 2 * half + side) return on(HIGH, (s - half - side) / R);
  return { at: [-R, HIGH - (s - 2 * half - side)], out: [-1, 0] };
}

/** Werksteine ringsum, jeder ein wenig anders. In den sieben oberen sitzen die Zeichen der Metalle. */
export function ring(kit: Kit): { stones: BufferGeometry[]; brass: BufferGeometry[] } {
  const random = kit.rng("steinring"), count = 26, stones: BufferGeometry[] = [], brass: BufferGeometry[] = [], names = Object.keys(SIGNS);
  const middle = (Math.PI * R + (HIGH - R) + (Math.PI * R) / 2) / (2 * Math.PI * R + 2 * (HIGH - R));
  for (let i = 0; i < count; i++) {
    const t0 = middle + (i - 0.5) / count, wrap = (t: number) => around(((t % 1) + 1) % 1), seam = 0.0016, steps = 4, proud = 0.03 + random() * 0.008;
    const key = i === 0, long = RING * (key ? 1.16 : 0.97 + random() * 0.05), inner: V2[] = [], outer: V2[] = [];
    for (let k = 0; k <= steps; k++) {
      const { at, out } = wrap(t0 + seam + ((1 / count - 2 * seam) * k) / steps);
      inner.push([at[0] + out[0] * 0.002, at[1] + out[1] * 0.002]);
      outer.push([at[0] + out[0] * long, at[1] + out[1] * long]);
    }
    const g = kit.extrude([...inner.reverse(), ...outer], { depth: proud + 0.02, bevel: 0.007, segments: 2, rim: 0 });
    stones.push(kit.paint(kit.place(g, { at: [0, 0, -0.02] }), { tone: -0.15 + random() * 0.3, wear: 0.12 }));
    const step = i > count / 2 ? i - count : i;
    if (Math.abs(step) > 3) continue;
    const { at, out } = wrap(t0 + 0.5 / count), turn = (Math.atan2(out[1], out[0]) * 180) / Math.PI - 90;
    brass.push(kit.place(sign(kit, names[3 - step], 0.088), { at: [at[0] + out[0] * RING * 0.5, at[1] + out[1] * RING * 0.5, proud + 0.0005], rotate: [0, 0, turn] }));
  }
  return { stones, brass };
}

const bar = (kit: Kit, up: boolean, long: number, at: V3): BufferGeometry =>
  kit.place(kit.bevelBox(up ? 0.044 : long, up ? long : 0.044, 0.05, { bevel: 0.012, segments: 2, rim: 0 }), { at });
const dusty = (kit: Kit, g: BufferGeometry) => kit.paint(g, { dirt: 0.34, where: ([x, y]) => 0.25 + Math.hypot(x, y) * 1.1 });

/** Flügel aus dunklem Holz mit dem Kreuz der Vorlage, dahinter vier Scheiben, jede etwas anders geneigt */
export function sash(kit: Kit): { wood: BufferGeometry[]; panes: BufferGeometry[]; metal: BufferGeometry[] } {
  const hole = capsule(-0.055), random = kit.rng("scheiben-rund"), halfAt = (y: number) => {
    const c = y < R ? R : y > HIGH ? HIGH : y;
    return Math.sqrt(Math.max(0, (R - 0.04) ** 2 - (y - c) ** 2));
  };
  const wood = [kit.place(kit.extrude({ outline: capsule(0.004), holes: [[...hole].reverse()] }, { depth: 0.055, bevel: 0.008, segments: 2, rim: 0 }), { at: [0, 0, PLANE - 0.028] }), bar(kit, true, H - 0.09, [0, H / 2, PLANE + 0.004]), bar(kit, false, W - 0.09, [0, CROSS, PLANE + 0.002])];
  const panes = [[-1, 0], [1, 0], [-1, 1], [1, 1]].map(([s, up]) => {
    const lo = up ? CROSS : 0.04, hi = up ? H - 0.04 : CROSS, rows = 9, side = Array.from({ length: rows + 1 }, (_, i) => { const y = lo + ((hi - lo) * i) / rows; return [s * halfAt(y), y] as V2; });
    const o: V2[] = [[0, lo], ...side, [0, hi]], cy = (lo + hi) / 2, points = [s * 0.25, 0, 0, ...o.flatMap(([x, y]) => [x, y - cy, 0])];
    const index = o.flatMap((_, i) => { const a = i + 1, b = ((i + 1) % o.length) + 1; return s > 0 ? [0, a, b] : [0, b, a]; });
    return kit.place(dusty(kit, finish({ points, index })), { at: [0, cy, PLANE - 0.006], rotate: [-3.6 - random() * 1.6, (random() - 0.5) * 2, 0] });
  });
  const knob = kit.place(kit.lathe([[0, 0], [0.011, 0], [0.009, 0.014], [0.016, 0.026], [0.013, 0.036], [0, 0.04]], { segments: 14 }), { at: [0.0, CROSS + 0.12, PLANE + 0.026], rotate: [90, 0, 0] });
  const hinges = [0.52, 1.14].map((y) => kit.place(kit.lathe([[0, -0.05], [0.011, -0.05], [0.011, 0.05], [0, 0.05]], { segments: 10 }), { at: [-R + 0.02, y, PLANE + 0.03] }));
  return { wood: wood.map((g) => kit.paint(g, { tone: -0.35 })), panes, metal: [knob, ...hinges] };
}

/** Breite Bank mit Wassernase auf zwei Knaggen, in der Mitte blank gesessen */
export function bench(kit: Kit): BufferGeometry[] {
  const top = kit.refine(kit.board(W + 0.34, 0.05, 0.3, { bevel: 0.01 }), 0.12);
  kit.paint(top, { wear: 0.8, where: ([x, , z]) => Math.max(0, 1 - Math.abs(x - 0.08) / 0.5) * (z > 0 ? 1 : 0.3) });
  const shape: V2[] = [[0, 0], [0.15, 0], [0.15, -0.02], [0.1, -0.05], [0.05, -0.11], [0.03, -0.17], [0, -0.17]];
  const knees = [-0.6, 0.6].map((x) => kit.place(kit.extrude(shape, { depth: 0.045, bevel: 0.005, rim: 0, center: true }), { at: [x, -0.05, 0.002], rotate: [0, -90, 0] }));
  return [kit.place(top, { at: [0, -0.026, 0.11] }), kit.place(kit.board(W + 0.24, 0.035, 0.05, { bevel: 0.008, rim: 0 }), { at: [0, -0.068, 0.027] }), ...knees];
}
