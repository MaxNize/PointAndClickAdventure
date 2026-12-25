// Steinmetzarbeit des Saals: Quader, Pfeiler mit Diensten, Blendbögen. Jeder Stein ist ein eigenes Stück mit eigenem Ton.
import { BufferAttribute, type BufferGeometry } from "three";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { type Arch, DADO, PIER, VOUSSOIR } from "./measures.ts";

/** Lässt nur Dreiecke stehen, die nach `toward` zeigen (`least`: Kosinus des Winkels), Farben bleiben. Decke und Vorderwand verdecken so von oben und außen nichts, und was in Wand oder Boden steckt, kostet keine Lichtwerte: Jede Ecke hat einen je Schicht. */
export function facing(g: BufferGeometry, toward: V3, least = -0.02): BufferGeometry {
  const at = g.getAttribute("position"), index = g.getIndex()!, kept: number[] = [], corner = (i: number): V3 => [at.getX(i), at.getY(i), at.getZ(i)];
  for (let i = 0; i < index.count; i += 3) {
    const ids = [0, 1, 2].map((k) => index.getX(i + k)), [a, b, c] = ids.map(corner), u = b.map((v, k) => v - a[k]), v = c.map((q, k) => q - a[k]);
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1;
    if (n.reduce((sum, q, k) => sum + q * toward[k], 0) / l > least) kept.push(...ids);
  }
  return pruned(g, kept);
}
/** Nur die Ecken, die `index` noch braucht */
function pruned(g: BufferGeometry, index: readonly number[]): BufferGeometry {
  const slot = new Map<number, number>();
  for (const i of index) if (!slot.has(i)) slot.set(i, slot.size);
  for (const [name, from] of Object.entries(g.attributes) as [string, BufferAttribute][]) {
    const { itemSize: n, array } = from, to = new (array.constructor as Float32ArrayConstructor)(slot.size * n);
    for (const [old, now] of slot) for (let k = 0; k < n; k++) to[now * n + k] = array[old * n + k]!;
    g.setAttribute(name, new BufferAttribute(to, n, from.normalized));
  }
  return g.setIndex(index.map((i) => slot.get(i)!));
}
/** In der Ansicht einer Wand: ohne die Rückseite, die in der Wand steckt */
const flush = (g: BufferGeometry): BufferGeometry => facing(g, [0, 0, 1], -0.5);

type Cut = { from: number; to: number; low?: number; high?: number };
const block = (kit: Kit, size: V3, at: V3, tone: number, bevel = 0.012): BufferGeometry =>
  kit.paint(flush(kit.place(kit.bevelBox(...size, { bevel, segments: 1, rim: 0 }), { at })), { tone, wear: 0.12 });

/** Quaderwerk einer Wand in der Ansicht von innen, mit Fußschicht und Gurtgesims. `gaps` bleiben frei. */
export function ashlar(kit: Kit, length: number, seed: string, gaps: readonly Cut[] = []): BufferGeometry[] {
  const random = kit.rng(`quader-${seed}`), out: BufferGeometry[] = [], free = (a: number, b: number) => gaps.every((g) => b <= g.from + 0.01 || a >= g.to - 0.01);
  const rows = Math.floor(DADO.top / DADO.course + 0.01);
  const put = (a: number, b: number, y: number, h: number, proud: number, tone: number) => {
    if (b - a > 0.05) out.push(block(kit, [b - a - 0.006, h - 0.006, 0.1], [(a + b) / 2, y + h / 2, proud - 0.05], tone));
  };
  for (const [a0, b0] of spans(length, gaps)) {
    for (let r = 0; r < rows; r++) {
      let x = a0 - (r % 2) * DADO.stone * 0.5 - random() * 0.1;
      while (x < b0) { const w = DADO.stone * (0.82 + random() * 0.5); put(Math.max(a0, x), Math.min(b0, x + w), r * DADO.course, DADO.course, (r ? 0.03 : 0.055) + random() * 0.007, -0.45 + random() * 0.55 - (r ? 0 : 0.2)); x += w; }
    }
    if (!free(a0, b0)) continue;
    for (let x = a0; x < b0 - 0.05; x += 1.1) {
      const w = Math.min(1.1, b0 - x), m = x + w / 2;
      out.push(block(kit, [w - 0.004, 0.06, 0.13], [m, DADO.top - 0.03, 0.02], -0.1 + random() * 0.2, 0.018), block(kit, [w - 0.004, 0.045, 0.1], [m, DADO.top - 0.08, 0.012], -0.35, 0.016));
    }
  }
  return out;
}
function spans(length: number, gaps: readonly Cut[]): V2[] {
  const out: V2[] = [];
  let from = -0.1;
  for (const g of [...gaps].sort((a, b) => a.from - b.from)) { if (g.from > from) out.push([from, g.from]); from = Math.max(from, g.to); }
  return from < length ? [...out, [from, length + 0.1]] : out;
}

/** Wandpfeiler in Lagen, davor ein runder Dienst mit Basis und Kelchkapitell. Mitte bei x, Rücken an z = 0. */
export function pier(kit: Kit, x: number, seed: number): BufferGeometry[] {
  const random = kit.rng(`pfeiler-${seed}`), w = PIER.half * 2, d = PIER.proud, out: BufferGeometry[] = [], top = PIER.capital - 0.1, r = 0.075;
  out.push(block(kit, [w + 0.12, 0.3, d + 0.17], [x, 0.15, (d + 0.17) / 2 - 0.02], -0.5, 0.014), block(kit, [w + 0.08, 0.09, d + 0.13], [x, 0.345, (d + 0.13) / 2 - 0.02], -0.3, 0.03));
  for (let y = 0.39, i = 0; y < top - 0.02; i++) {
    const h = Math.min(0.42 + random() * 0.08, top - y);
    out.push(block(kit, [w + (random() - 0.5) * 0.006, h - 0.005, d + 0.05], [x, y + h / 2, d / 2 - 0.025 + random() * 0.003], -0.35 + random() * 0.5));
    y += h;
  }
  const shaft = kit.refine(kit.lathe([[r + 0.045, 0.39], [r + 0.045, 0.43], [r + 0.02, 0.455], [r + 0.03, 0.475], [r + 0.012, 0.5], [r, 0.51], [r, 1.9], [r + 0.014, 1.915], [r + 0.014, 1.945], [r, 1.96], [r, 3.3], [r + 0.012, 3.31], [r + 0.012, 3.33], [r - 0.004, 3.345], [r + 0.03, 3.46], [r + 0.075, 3.52]], { segments: 18, bevel: 0.004 }), 0.35);
  out.push(kit.paint(facing(kit.place(shaft, { at: [x, 0, d] }), [0, 0, 1], -0.25), { tone: -0.2, wear: 0.2 }));
  out.push(block(kit, [w + 0.09, 0.1, d + 0.15], [x, PIER.capital - 0.05, (d + 0.15) / 2 - 0.02], 0, 0.022), block(kit, [w + 0.03, 0.05, d + 0.1], [x, PIER.capital - 0.12, (d + 0.1) / 2 - 0.02], -0.3, 0.018));
  return out.map((g) => kit.paint(g, { dirt: 0.25, tone: -0.4, where: ([, y]) => Math.max(0, 1 - y / 0.5, (y - 3) / 0.9 * 0.5) }));
}

/** Keilsteine eines Blendbogens in zwei Schichten: vorn schmaler, dahinter breiter, dazwischen eine Kehle voll Schatten */
export function voussoirs(kit: Kit, a: Arch, seed: number): BufferGeometry[] {
  const random = kit.rng(`bogen-${seed}`), count = Math.round((a.rx + a.ry) * 7.5) | 1, on = (t: number, grow: number): V2 => [Math.cos(t) * (a.rx + grow), Math.sin(t) * (a.ry + grow)];
  return Array.from({ length: count }, (_, i) => {
    const t0 = (Math.PI * i) / count + 0.003, t1 = (Math.PI * (i + 1)) / count - 0.003, key = i === (count - 1) / 2, tone = -0.35 + random() * 0.5;
    return [[0, VOUSSOIR * 0.62, 0.1], [VOUSSOIR * 0.5, VOUSSOIR, 0.15]].map(([lo, hi, deep]) => {
      const grow = key ? 0.03 : 0, line = (g: number) => [0, 0.5, 1].map((k) => on(t0 + (t1 - t0) * k, g));
      const g = kit.extrude([...line(lo - grow).reverse(), ...line(hi)].reverse(), { depth: deep + grow + random() * 0.006 + 0.02, bevel: 0.01, segments: 2, rim: 0 });
      return kit.paint(flush(kit.place(g, { at: [a.x, PIER.capital, -0.02] })), { tone, wear: 0.12 });
    });
  }).flat();
}

/** Portal um die Tür in der Ansicht der Wand: Gewände, Sturz mit Entlastungsbogen */
export function portal(kit: Kit, x: number, half: number, height: number): BufferGeometry[] {
  const out: BufferGeometry[] = [], random = kit.rng("portal");
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) {
    const h = height / 6, w = i % 2 ? 0.26 : 0.2;
    out.push(block(kit, [w, h - 0.005, 0.14], [x + s * (half + w / 2), h * (i + 0.5), 0.03], -0.3 + random() * 0.4));
  }
  out.push(block(kit, [half * 2 + 0.56, 0.26, 0.17], [x, height + 0.13, 0.035], -0.05), block(kit, [half * 2 + 0.66, 0.06, 0.22], [x, height + 0.29, 0.05], -0.2, 0.018));
  return out;
}
