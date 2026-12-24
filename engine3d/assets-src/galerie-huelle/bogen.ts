// Gurtbogen zwischen Vorraum und Saal: Korbbogen auf Pfeilern mit Sockel, Spiegel und Kapitell, Archivolte, Zwickelfelder, Schlussstein mit Auge.
import { ShapeUtils, Vector2, type BufferGeometry } from "three";
import type { Kit } from "../kit/types.ts";
import { finish, type V2 } from "../kit/solid.ts";
import { strip } from "../buehne-huelle/leiste.ts";
import { clamp, collar, disc, leaf, own, polished } from "./bau.ts";
import { ARCH, DADO, H, MIDDLE, SUNK, X0, X1 } from "./masse.ts";
import { against, field } from "./relief.ts";
import { archCornice } from "./gebaelk.ts";

const HALF = (ARCH.right - ARCH.left) / 2, RISE = ARCH.soffit - ARCH.spring, TOP = H + 0.2, DEEP = ARCH.front - ARCH.back;
/** Unterkante des Bogens bei x, gleich dem Scheitel des Grundrisses in der Mitte. */
export const soffitAt = (x: number) => ARCH.spring + RISE * Math.sqrt(Math.max(0, 1 - ((x - MIDDLE) / HALF) ** 2));
/** Bogenlinie von links nach rechts, um `off` nach außen versetzt: Dort wächst das Profil der Archivolte hin. */
const curve = (segments: number, off = 0, from = 0, to = 1): V2[] => Array.from({ length: segments + 1 }, (_, i) => {
  const t = Math.PI * (1 - from - ((to - from) * i) / segments), n = [Math.cos(t) * RISE, Math.sin(t) * HALF], l = Math.hypot(...n);
  return [MIDDLE + Math.cos(t) * HALF + (n[0] / l) * off, ARCH.spring + Math.sin(t) * RISE + (n[1] / l) * off];
});

/** Rohbau: vorn, hinten und die Laibung. */
function core(kit: Kit): BufferGeometry[] {
  const outline: V2[] = [[X0 - SUNK, -SUNK], [ARCH.left, -SUNK], ...curve(28), [ARCH.right, -SUNK], [X1 + SUNK, -SUNK], [X1 + SUNK, TOP], [X0 - SUNK, TOP]];
  const shape = finish({ points: outline.flatMap(([x, y]) => [x, y, 0]), index: ShapeUtils.triangulateShape(outline.map(([x, y]) => new Vector2(x, y)), []).flat() }), wall = kit.refine(shape, 1.1);
  const opening: V2[] = [[ARCH.left, -SUNK], ...curve(28), [ARCH.right, -SUNK]], n = opening.length, index: number[] = [];
  for (let i = 0; i < n - 1; i++) index.push(i, i + n, i + n + 1, i, i + n + 1, i + 1);
  const reveal = finish({ points: [ARCH.front, ARCH.back].flatMap((z) => opening.flatMap(([x, y]) => [x, y, z])), index }, { crease: 30 });
  return [kit.place(wall, { at: [0, 0, ARCH.front] }), kit.place(wall, { at: [2 * MIDDLE, 0, ARCH.back], rotate: [0, 180, 0] }), reveal];
}

const PEDESTAL: V2[] = [[-SUNK, 0.05], [DADO.plinth - 0.03, 0.05], [DADO.plinth - 0.012, 0.042], [DADO.plinth, 0.03], [0.19, 0.02], [0.77, 0.02], [0.79, 0.034], [0.82, 0.038], [0.85, 0.05], [0.888, 0.053], [DADO.top, 0.045], [DADO.top + 0.02, 0.026], [DADO.top + 0.05, 0]];
const CAPITAL: V2[] = [[3.125, 0], [3.13, 0.014], [3.15, 0.014], [3.156, 0], [3.262, 0], [3.268, 0.01], [3.284, 0.012], [3.3, 0.028], [3.34, 0.046], [3.352, 0.042], [3.358, 0.052], [3.402, 0.052], [ARCH.spring, 0.042], [ARCH.spring, 0]];

/** Pfeiler an einer Seitenwand: Sockel mit Feld, Schaft mit Spiegel vorn, innen und hinten, Kapitell mit Rosetten. */
function pier(kit: Kit, side: "links" | "rechts"): { stone: BufferGeometry[]; gold: BufferGeometry[] } {
  const z = (ARCH.back + ARCH.front) / 2, out = ARCH.left - X0, put = (g: BufferGeometry) => against(kit, side, g, z), stone: BufferGeometry[] = [], gold: BufferGeometry[] = [];
  stone.push(put(polished(kit, collar(DEEP, out, PEDESTAL), -0.75)), put(polished(kit, collar(DEEP, out, CAPITAL, 2), -0.35)));
  // Spiegel: [Mitte quer, Drehung, Breite] für vorn, innen, hinten. Innen zeigt lokal nach +z, vorn und hinten sind die Flanken.
  const faces: [turn: number, w: number, at: (g: BufferGeometry) => BufferGeometry][] = [
    [0, DEEP, (g) => kit.place(g, { at: [0, 0, out] })],
    [90, out, (g) => kit.place(g, { at: [DEEP / 2, 0, out / 2], rotate: [0, 90, 0] })],
    [-90, out, (g) => kit.place(g, { at: [-DEEP / 2, 0, out / 2], rotate: [0, -90, 0] })],
  ];
  const rose = kit.merge(...[0, 60, 120, 180, 240, 300].map((turn) => kit.place(leaf([[0, 0.008], [0, 0.026], [0, 0.043]], [0.005, 0.014, 0], 0.01), { rotate: [0, 0, turn] })), disc([[0, 0.014], [0.009, 0.009], [0.012, 0]], 8));
  for (const [, w, at] of faces) {
    const panel = kit.place(field(w - 0.07, 2.02, [[0, 0], [0.006, 0.014], [0.02, 0.018], [0.036, 0.018], [0.052, 0.004], [0.06, 0.001]]), { at: [0, 2.05, 0] });
    const die = kit.place(field(w - 0.08, 0.5, [[0, 0.02], [0.006, 0.03], [0.024, 0.032], [0.04, 0.022], [0.075, 0.034], [0.08, 0.034]]), { at: [0, 0.48, 0] });
    stone.push(put(at(polished(kit, panel, -0.6))), put(at(polished(kit, die, -0.65))));
    for (const x of w > 0.3 ? [-0.12, 0, 0.12] : [0]) gold.push(put(own(at(kit.place(rose, { at: [x, 3.209, 0.001] })))));
  }
  return { stone, gold };
}

const FASCIAE: V2[] = [[-0.004, 0], [0, 0.026], [0.012, 0.03], [0.062, 0.03], [0.066, 0.04], [0.122, 0.04], [0.127, 0.05], [0.142, 0.054], [0.165, 0.072], [0.2, 0.076], [0.212, 0.06], [0.216, 0]];
const PLAIN: V2[] = [[-0.004, 0], [0, 0.028], [0.09, 0.034], [0.095, 0.046], [0.14, 0.05], [0.17, 0.07], [0.212, 0.06], [0.216, 0]];

/** Schlussstein: nach oben breiter, unten eine Volute, darauf das Auge. Lider, Augapfel, goldene Iris. */
function keystone(kit: Kit): { stone: BufferGeometry[]; gold: BufferGeometry[] } {
  const y0 = ARCH.soffit - 0.055, y1 = 4.455, out = 0.12, widen = (g: BufferGeometry) => kit.deform(g, (p) => { p.x *= 0.78 + 0.36 * ((p.y - y0) / (y1 - y0)); p.z += 0.03 * clamp((p.y - y0) / (y1 - y0)); }, { crease: 38 });
  const block = widen(collar(0.3, out, [[y0, -0.012], [y0 + 0.012, 0], [4.36, 0], [4.372, 0.014], [4.4, 0.018], [4.42, 0.03], [y1, 0.03], [y1, -0.1]]));
  const base = finish({ points: [-0.11, y0, 0, 0.11, y0, 0, 0.11, y0, out - 0.012, -0.11, y0, out - 0.012], index: [0, 1, 2, 0, 2, 3] });
  const roll = kit.place(kit.lathe([[0, -0.128], [0.03, -0.128], [0.034, -0.12], [0.026, -0.1], [0.026, 0.1], [0.034, 0.12], [0.03, 0.128], [0, 0.128]], { segments: 12, bevel: 0 }), { at: [0, y0 + 0.034, out + 0.006], rotate: [0, 0, 90] });
  // Mandelform aus zwei Bögen, spitz nach beiden Seiten
  const eye = 4.225, face = out + 0.017, lens = (w: number, h: number): V2[] => { const n = 9; return [...Array.from({ length: n }, (_, i): V2 => { const t = (i / n) * Math.PI; return [Math.cos(t) * w, eye + Math.sin(t) ** 1.25 * h]; }), ...Array.from({ length: n }, (_, i): V2 => { const t = (i / n) * Math.PI; return [-Math.cos(t) * w, eye - Math.sin(t) ** 1.25 * h * 0.8]; })]; };
  const lids = kit.place(strip(lens(0.135, 0.078), [[0.0, 0.004], [0.004, 0.02], [-0.012, 0.03], [-0.026, 0.018], [-0.034, 0]], { closed: true, crease: 30 }), { at: [0, 0, face] });
  const brow = kit.place(leaf([[-0.15, eye + 0.055], [-0.08, eye + 0.108], [0, eye + 0.124], [0.08, eye + 0.108], [0.15, eye + 0.055]], [0.002, 0.011, 0.014, 0.011, 0.002], 0.018), { at: [0, 0, face - 0.002] });
  const ball = kit.place(disc([[0, 0.034], [0.03, 0.031], [0.055, 0.02], [0.07, 0]], 16), { at: [0, eye + 0.004, face - 0.004], scale: [1.7, 0.95, 1] });
  const iris = kit.place(disc([[0.021, 0.032], [0.024, 0.044], [0.043, 0.042], [0.049, 0.026]], 18), { at: [0, eye + 0.006, face] }), pupil = kit.place(disc([[0, 0.034], [0.022, 0.032]], 10), { at: [0, eye + 0.006, face] });
  return { stone: [...[block, base, roll].map((g) => polished(kit, g, -0.45)), polished(kit, lids, -0.1), polished(kit, brow, -0.15), polished(kit, ball, 0.35), polished(kit, pupil, -1)], gold: [own(iris)] };
}

export function arch(kit: Kit): { core: BufferGeometry[]; stone: BufferGeometry[]; gold: BufferGeometry[]; stucco: BufferGeometry[] } {
  const front = (g: BufferGeometry) => kit.place(g, { at: [0, 0, ARCH.front] }), back = (g: BufferGeometry) => kit.place(g, { at: [2 * MIDDLE, 0, ARCH.back], rotate: [0, 180, 0] });
  // Zwickel: Feld zwischen Archivolte, Wand und Gesims
  const spandrel = (side: number) => { const arc = curve(14, 0.3, 0.02, 0.435).filter(([x]) => x > X0 + 0.12), corner: V2[] = [...arc, [arc[arc.length - 1][0], 4.37], [X0 + 0.12, 4.37], [X0 + 0.12, arc[0][1] - 0.05]]; return strip(side < 0 ? corner : corner.map(([x, y]): V2 => [2 * MIDDLE - x, y]).reverse(), [[0, 0], [0.005, 0.014], [0.018, 0.018], [0.03, 0.01], [0.036, 0]], { closed: true, step: 0.8 }); };
  // Schlussstein und Zwickelfelder nur vorn: Von hinten schneidet der Bilderrahmen den Bogen darunter ab
  const key = keystone(kit), piers = [pier(kit, "links"), pier(kit, "rechts")], spandrels = [spandrel(-1), spandrel(1)].map((g) => polished(kit, g, -0.4));
  const thread = strip(curve(40), [[0.128, 0.05], [0.131, 0.058], [0.137, 0.058], [0.14, 0.052]], { crease: 60 }), at = (g: BufferGeometry) => kit.place(g, { at: [MIDDLE, 0, 0] });
  return {
    core: core(kit).map((g) => polished(kit, g, -0.8)),
    stone: [...piers.flatMap((p) => p.stone), front(polished(kit, strip(curve(40), FASCIAE, { crease: 32 }), -0.4)), back(polished(kit, strip(curve(28), PLAIN, { crease: 32 }), -0.4)), ...spandrels.map(front), ...key.stone.map(at).map(front)],
    gold: [...piers.flatMap((p) => p.gold), front(own(thread)), ...key.gold.map(at).map(front)],
    stucco: [front(kit.place(archCornice(kit), { at: [MIDDLE, 0, 0] })), back(kit.place(archCornice(kit), { at: [MIDDLE, 0, 0] }))],
  };
}
