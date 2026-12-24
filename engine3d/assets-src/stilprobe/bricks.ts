// Mauerwerk: Das Material `ziegel` malt den Verband, hier kommt dazu, was Tiefe braucht. Vorstehende Steine sitzen genau
// auf ihrem Platz im Muster, Bogensteine bekommen je einen eigenen Stein des Musters.
import { BufferAttribute, type BufferGeometry } from "three";
import type { Kit } from "../kit/types.ts";
import type { V2, V3 } from "../kit/solid.ts";

/** Verband des Materials (recipes.ts, `bricks`): Breite mal Höhe je Stein mit Fuge. */
const W = 0.25, H = 0.083;
/** So weit stecken Wände im Boden. Endet die Wand auf Bodenhöhe, sieht man durch die Fuge den hellen Himmel. */
export const SUNK = 0.08;
/** `hash` aus three/tsl, für dieselbe Reihenversetzung wie im Material. */
function hash(seed: number): number {
  const state = (Math.imul(seed, 747796405) + 2891336453) >>> 0, word = Math.imul(((state >>> ((state >>> 28) + 4)) ^ state) >>> 0, 277803737) >>> 0;
  return (((word >>> 22) ^ word) >>> 0) / 4294967296;
}
const left = (row: number, col: number): number => (col - row * 0.5 - hash(row + 500) * 0.12) * W;

/** Legt die UV eines um den Ursprung gebauten Steins ganz in das Innere von Stein (`row`, `col`), also ohne Fuge. */
function onBrick(kit: Kit, g: BufferGeometry, row: number, col: number): BufferGeometry {
  g.computeBoundingBox();
  const p = g.attributes.position, box = g.boundingBox!, uv = new Float32Array(p.count * 2), wide = box.max.x - box.min.x >= box.max.y - box.min.y;
  for (let i = 0; i < p.count; i++) {
    const x = (p.getX(i) - box.min.x) / (box.max.x - box.min.x), y = (p.getY(i) - box.min.y) / (box.max.y - box.min.y), [a, b] = wide ? [x, y] : [y, x];
    uv.set([left(row, col) + W * (0.09 + 0.82 * a), (row + 0.22 + 0.56 * b) * H], i * 2);
  }
  g.setAttribute("uv", new BufferAttribute(uv, 2));
  g.userData.uv = "wall";
  // Kanten nur auf der Fase: Ohne Randstreifen liefe die Abnutzung über den ganzen Stein, und er stäche rosa heraus.
  return kit.paint(g, { wear: 0.45, where: (_, n) => (Math.max(...n.map(Math.abs)) < 0.93 ? 1 : 0) });
}

export type Hole = { outline: V2[]; clear: (x: number, y: number) => boolean };

/** Segmentbogen über einer Öffnung: Umriss, Bogenmitte, Winkel. */
export function archway(x: number, width: number, bottom: number, spring: number, crown: number): Hole & { center: V2; radius: number; half: number } {
  const half = width / 2, rise = crown - spring, radius = (half * half + rise * rise) / (2 * rise), cy = crown - radius, angle = Math.asin(half / radius), steps = 24;
  const outline: V2[] = [[x - half, bottom], [x + half, bottom]];
  for (let i = 0; i <= steps; i++) { const a = angle - (2 * angle * i) / steps; outline.push([x + radius * Math.sin(a), cy + radius * Math.cos(a)]); }
  return { outline, center: [x, cy], radius, half: angle, clear: (px, py) => Math.abs(px - x) > half + 0.16 || py < bottom - 0.12 || Math.hypot(px - x, py - cy) > radius + 0.4 };
}

/** Bogensteine rund um eine Öffnung, als Rollschicht, leicht vorstehend. In der Ebene z = 0, Sicht von +Z. */
export function voussoirs(kit: Kit, { center: [cx, cy], radius, half }: ReturnType<typeof archway>, seed: string): BufferGeometry[] {
  const random = kit.rng(`bogen-${seed}`), long = 0.235, count = Math.round((2 * half * radius) / 0.082), step = (2 * half) / count;
  return Array.from({ length: count }, (_, i) => {
    const a = -half + (i + 0.5) * step, w = step * radius - 0.014, key = i * 2 === count - 1;
    const g = kit.deform(kit.bevelBox(w, long * (key ? 1.22 : 1), 0.09, { bevel: 0.006, rim: 0 }), (p) => { p.x *= 1 + (p.y + long / 2) / radius; });
    return kit.place(kit.paint(onBrick(kit, g, 60 + i, Math.floor(random() * 40)), { tone: -0.35 + random() * 0.2 }), { at: [cx + Math.sin(a) * (radius + long / 2 + 0.004), cy + Math.cos(a) * (radius + long / 2 + 0.004), -0.02 + random() * 0.008 + (key ? 0.012 : 0)], rotate: [0, 0, (-a * 180) / Math.PI + (random() - 0.5) * 1.6] });
  });
}

/** Mörtelbett hinter den Bogensteinen, sonst stehen die Fugen als schwarze Striche über den Bogen hinaus. */
export function mortar(kit: Kit, { center: [cx, cy], radius, half }: ReturnType<typeof archway>): BufferGeometry {
  const arc = (r: number, back: boolean): V2[] => Array.from({ length: 25 }, (_, i) => { const a = (back ? 1 : -1) * (half - (2 * half * i) / 24); return [cx + r * Math.sin(a), cy + r * Math.cos(a)]; });
  const g = kit.place(kit.extrude([...arc(radius + 0.001, false), ...arc(radius + 0.236, true)], { depth: 0.034, bevel: 0.002, segments: 1, rim: 0 }), { at: [0, 0, -0.012] });
  // Alle UV auf eine Fuge
  g.setAttribute("uv", new BufferAttribute(new Float32Array(g.attributes.position.count * 2).map((_, i) => (i % 2 ? 0.0008 : i * 0.013)), 2));
  g.userData.uv = "wall";
  return g;
}

/** Einzelne Steine stehen vor. `wall`: Breite und Höhe, `density` je Quadratmeter. */
export function looseBricks(kit: Kit, [width, height]: V2, holes: Hole[], density: number, seed: string): BufferGeometry[] {
  const random = kit.rng(`steine-${seed}`), out: BufferGeometry[] = [], used = new Set<string>();
  for (let i = 0; i < width * height * density; i++) {
    const row = 2 + Math.floor(random() * (height / H - 6)), col = Math.floor((random() * width) / W + row * 0.5 + 0.5), x = left(row, col) + W / 2, y = (row + 0.5) * H, proud = 0.003 + 0.011 * random() ** 2, key = `${row},${col}`, turn = (random() - 0.5) * 2.4;
    if (used.has(key) || x < 0.15 || x > width - 0.15 || holes.some((h) => !h.clear(x, y))) continue;
    used.add(key);
    out.push(kit.place(onBrick(kit, kit.bevelBox(W - 0.013, H - 0.013, 0.06, { bevel: 0.007, rim: 0 }), row, col), { at: [x, y, proud - 0.03], rotate: [0, turn, 0] }));
  }
  return out;
}

/** Wand mit Öffnungen als geschlossener Körper, Vorderseite bei z = 0. Er wirft den Schatten, der das Fensterlicht formt. */
export const wall = (kit: Kit, [width, height]: V2, holes: Hole[], thick: number): BufferGeometry =>
  // Fein genug geteilt, sonst zieht die Verdeckung am Sockel und am Fenster über Meter in die Fläche.
  kit.place(kit.refine(kit.extrude({ outline: [[0, -SUNK], [width, -SUNK], [width, height], [0, height]], holes: holes.map((h) => h.outline) }, { depth: thick, bevel: 0.004, segments: 1, rim: 0 }), 0.35), { at: [0, 0, -thick] as V3 });
