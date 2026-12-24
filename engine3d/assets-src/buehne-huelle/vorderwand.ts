// Vorderwand mit Loge. Die Standardkamera steht hinter dieser Wand und sieht hindurch, weil alle Flächen nach innen zeigen.
// Deshalb ist hier alles Relief: Keine Fläche kippt so weit, dass man sie von draußen sehen könnte (Test in huelle.test.ts).
import { ShapeUtils, Vector2, type BufferGeometry } from "three";
import type { Kit } from "../kit/index.ts";
import { finish, type V2 } from "../kit/solid.ts";
import { archPath, strip } from "./leiste.ts";
import { FRONT, HEIGHT, near, onWall, own, SUNK, WALLS, WIDTH } from "./plan.ts";
import { plaster, sheet } from "./saal.ts";

const LOGE = { x0: 3.1, x1: 6.5, y0: 2.55, spring: 3.35, crown: 4.35 }, MIDDLE = WIDTH / 2;
const steps = (from: number, to: number, n: number) => Array.from({ length: n + 1 }, (_, i) => from + ((to - from) * i) / n);
/** Profil der Breite `w` und Höhe `h`, die Flanken höchstens so steil, dass man sie von draußen nicht sieht. */
const soft = (w: number, h: number, base = 0): V2[] => { const f = Math.min(w / 2, h / 0.52), top = Math.min(h, f * 0.52); return [[0, base], [f, base + top], ...(f < w / 2 ? [[w - f, base + top] as V2] : []), [w, base]]; };

function face(outline: readonly V2[], holes: readonly (readonly V2[])[]): BufferGeometry {
  const v = (p: readonly V2[]) => p.map(([x, y]) => new Vector2(x, y)), ring = v(outline), inner = holes.map(v);
  if (ShapeUtils.isClockWise(ring)) ring.reverse();
  for (const h of inner) if (!ShapeUtils.isClockWise(h)) h.reverse();
  const all = [ring, ...inner].flat();
  return finish({ points: all.flatMap((p) => [p.x, p.y, 0]), index: ShapeUtils.triangulateShape(ring, inner).flatMap(([a, b, c]) => [a, b, c]) });
}

/** Rosette der Brüstung, flache Kuppel mit Ring, hinten offen. */
function boss(): BufferGeometry {
  const rings: V2[] = [[0, 0.03], [0.03, 0.026], [0.045, 0.016], [0.062, 0.024], [0.085, 0.014], [0.115, -0.004]], turn = 20, points: number[] = [], index: number[] = [], n = rings.length;
  for (let i = 0; i < turn; i++) for (const [r, z] of rings) points.push(Math.cos((i / turn) * Math.PI * 2) * r, Math.sin((i / turn) * Math.PI * 2) * r, z);
  for (let i = 0; i < turn; i++) for (let k = 0; k < n - 1; k++) { const p = i * n + k, q = ((i + 1) % turn) * n + k; index.push(p, p + 1, q + 1, p, q + 1, q); }
  return finish({ points, index });
}

export type FrontWall = { plaster: BufferGeometry[]; /** Aufgesetzter Stuck, gehört in den `pivot:`. */ relief: BufferGeometry[]; wood: BufferGeometry[]; cloth: BufferGeometry[]; gold: BufferGeometry[]; cut: BufferGeometry };

export function frontWall(kit: Kit): FrontWall {
  const place = (g: BufferGeometry) => own(onWall(kit, WALLS.front, g)), tone = (g: BufferGeometry, t: number, dirt = 0.15) => kit.paint(g, { tone: t, dirt });
  const arch = archPath(LOGE.x0, LOGE.x1, LOGE.y0, LOGE.spring, LOGE.crown, 14);
  const wall = kit.refine(face([[0, -SUNK], [WIDTH, -SUNK], [WIDTH, HEIGHT], [0, HEIGHT]], [arch]), 0.55);
  // Loge: dunkler Rückraum, zwei Vorhänge, davor die gewölbte Brüstung
  const back = kit.place(tone(sheet(steps(0.4, 9.2, 10), steps(1, 5.9, 6)), -0.9, 0.7), { at: [0, 0, -0.85] });
  const frame = [strip(arch, soft(0.17, 0.05), { closed: true, step: 0.6, crease: 25 }), strip(archPath(LOGE.x0 - 0.12, LOGE.x1 + 0.12, LOGE.y0, LOGE.spring, LOGE.crown + 0.12, 14), soft(0.09, 0.022), { closed: true, step: 0.8, crease: 25 })];
  const swell = (t: number) => { const s = Math.min(1, Math.min(t, 1 - t) / 0.13); return s * s * (3 - 2 * s); };
  const line = (y: number): V2[] => [[LOGE.x0 - 0.35, y], [LOGE.x1 + 0.35, y]], belly: V2[] = [[-0.12, 0], [0, 0.06], [0.14, 0.13], [0.3, 0.165], [0.44, 0.15], [0.54, 0.13], [0.6, 0.165], [0.66, 0.165], [0.72, 0.12]];
  const parapet = strip(line(2.02), belly, { step: 0.16, crease: 30, lift: swell }), at = (s: number) => swell((s - LOGE.x0 + 0.35) / (LOGE.x1 - LOGE.x0 + 0.7));
  const bead = [0.05, 0.46].map((d) => kit.deform(strip(line(2.02 + d), soft(0.05, 0.013), { step: 0.16 }), (p) => { p.z += at(p.x) * (d < 0.1 ? 0.092 : 0.142); }));
  const rosette = boss();
  const rosettes = [3.75, 4.45, 5.15, 5.85].map((x) => kit.place(rosette, { at: [x, 2.31, 0.158] }));
  // Vorhänge der Loge, seitlich gerafft: Falten mit höchstens 32 Grad Neigung
  const drape = (side: number) => {
    const rows = steps(2.4, 4.4, 9), cols = steps(0, 1, 28), waist = (y: number) => 0.52 + 0.75 * Math.max(0, (y - 2.95) / 1.45) ** 1.3 + 0.16 * Math.max(0, (2.95 - y) / 0.5);
    return kit.deform(sheet(cols, rows), (p) => { const w = waist(p.y), u = p.x; p.x = side < 0 ? 2.98 + u * w : 6.62 - (1 - u) * w; p.z = -0.12 + Math.sin(u * Math.PI * 9) * 0.0105 * (w / 0.6); }, { crease: 80 });
  };
  // Lehnen der Logenstühle: flacher Bogen, helles Polster und zwei Knöpfe auf den Schultern, sonst liest man sie als Löcher oder Türen
  const seats = [[3.84, 0], [4.42, 0.02], [5.2, 0.045], [5.76, 0.01]].map(([x, more]) => {
    const w = 0.2, top = 3.15 + more, shape = archPath(x - w, x + w, 2.4, top - 0.075, top, 8);
    const cushion = kit.deform(kit.refine(face(shape, []), 0.12), (p) => { const u = Math.min(1, Math.max(Math.abs(p.x - x) / w, (p.y - top + 0.3) / 0.3)); p.z = 0.05 * (1 - u ** 3); });
    return { pad: kit.place(cushion, { at: [0, 0, -0.4] }), bow: kit.place(strip(shape, soft(0.05, 0.026), { closed: true, crease: 25 }), { at: [0, 0, -0.396] }), knobs: [-1, 1].map((s) => kit.place(rosette, { at: [x + s * (w - 0.022), top - 0.07, -0.37], scale: 0.24 })) };
  });
  // Darunter die Saaltür: zwei gepolsterte Flügel, links und rechts Holzsockel
  const door = archPath(4.05, 5.55, -0.05, 1.8, 1.8, 1), pad = (x: number, y: number, w: number, h: number): V2[] => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
  const wood = [
    ...[[0, 3.88], [5.72, WIDTH]].flatMap(([a, b]) => { const n = 6, w = (b - a) / n; return [strip([[a, 0], [b, 0]], [[-0.03, 0.045], [0.14, 0.045], [0.2, 0.012]], { step: 0.6 }), sheet(steps(a, b, 6), [0.15, 0.6, 1.0], undefined, () => 0.012), strip([[a, 0.98], [b, 0.98]], soft(0.11, 0.036, 0.012), { step: 0.4, crease: 25 }), ...Array.from({ length: n }, (_, i) => strip(pad(a + i * w + 0.05, 0.22, w - 0.1, 0.7), soft(0.08, 0.022, 0.012), { closed: true, crease: 25 }))]; }),
    strip([[4.05, -0.05], [5.55, -0.05], [5.55, 1.92], [4.05, 1.92]], [[-0.17, 0], [-0.12, 0.034], [-0.05, 0.034], [0, 0.004]], { closed: true, step: 0.5, crease: 25 }),
    kit.place(face(door, []), { at: [0, 0, 0.004] }), ...[4.09, 4.83].flatMap((x) => [0.12, 1.02].map((y) => strip(pad(x, y, 0.68, y < 1 ? 0.8 : 0.78), soft(0.1, 0.03, 0.005), { closed: true, step: 0.4, crease: 25 }))),
  ].map((g) => kit.paint(kit.uv(g, "grain", { along: "x" }), { wear: 0.5, where: (p) => near(p[1], 1.04, 0.04) + near(p[0], MIDDLE, 0.12) * near(p[1], 1.05, 0.3) }));
  // So breit, dass auch gedreht und herausgezoomt keine Bildecke daran vorbeisieht. Vom Rund der Rotunde bleibt es 1,3 m weg.
  const wide = 1.65, deep = 1.35, outer: V2[] = [[-wide, -deep], [WIDTH + wide, -deep], [WIDTH + wide, HEIGHT + deep], [-wide, HEIGHT + deep]];
  return {
    plaster: [plaster(kit, wall, [[2, 3.6, 0.9, -0.3], [8.1, 2.3, 0.7, 0.2]]), back].map(place),
    relief: [...frame.map((g) => tone(g, 0.22)), tone(parapet, 0.22, 0.2), tone(strip([[0, 5.02], [WIDTH, 5.02]], [[0, 0], [0.06, 0.035], [0.2, 0.05], [0.3, 0.12], [0.36, 0.12], [0.42, 0.08]], { step: 1.2, crease: 25 }), 0.22)].map(place),
    wood: [...wood, ...seats.map(({ bow }) => kit.paint(kit.uv(bow, "grain", { along: "y" }), { tone: 1, wear: 0.9 }))].map(place),
    cloth: [...[-1, 1].map((s) => tone(drape(s), 0.55, 0.1)), ...seats.map(({ pad }) => tone(pad, 1, 0))].map(place),
    gold: [...bead, ...rosettes, ...seats.flatMap(({ knobs }) => knobs)].map((g) => place(kit.paint(g, { wear: 0.45, dirt: 0.2 }))),
    cut: own(kit.place(face(outer, [[[0, -0.012], [WIDTH, -0.012], [WIDTH, HEIGHT], [0, HEIGHT]]]), { at: [0, 0, FRONT + 0.002] })),
  };
}
