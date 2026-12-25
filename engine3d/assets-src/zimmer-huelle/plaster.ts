// Verputzte Wände: von Hand gezogen und darum wellig, an zwei Stellen bis auf die Ziegel abgeplatzt. Alles zeigt nach innen.
import { type BufferGeometry } from "three";
import type { Kit } from "../kit/types.ts";
import { finish, type V2 } from "../kit/solid.ts";
import { sheet } from "../werkstatt-huelle/masonry.ts";

/** So dick ist der Putz an den Bruchstellen */
export const THICK = 0.022;
export type Patch = { at: V2; r: V2; seed: string };

/** Ausgefranster Fleck, gegen den Uhrzeigersinn */
export function ragged(kit: Kit, { at: [cx, cy], r: [rx, ry], seed }: Patch): V2[] {
  const random = kit.rng(`putz-${seed}`), n = 44, phase = random() * 9;
  return Array.from({ length: n }, (_, i): V2 => {
    const a = (i / n) * Math.PI * 2, wave = kit.noise(Math.cos(a) * 1.7 + phase, Math.sin(a) * 1.7, phase) - 0.5;
    const f = 1 + wave * 0.95 + (random() - 0.5) * 0.12;
    return [cx + Math.cos(a) * rx * f, cy + Math.sin(a) * ry * f];
  });
}

/** Streifen, der einen Umriss (gegen den Uhrzeigersinn) von der Wandfläche in die Tiefe zieht, Blick in das Loch hinein */
export function rim(outline: V2[], depths: readonly number[]): BufferGeometry {
  const n = depths.length, index: number[] = [], loop = [...outline, outline[0]];
  for (let i = 0; i < loop.length - 1; i++) for (let k = 0; k < n - 1; k++) {
    const a = i * n + k;
    index.push(a, a + n, a + n + 1, a, a + n + 1, a + 1);
  }
  return finish({ points: loop.flatMap(([x, y]) => depths.flatMap((z) => [x, y, z])), index }, { crease: 40 });
}

/** Wellen des Putzes: höchstens 9 mm nach hinten, an den Rändern null, damit nichts aufklafft */
export function uneven(kit: Kit, g: BufferGeometry, [w, h]: V2, seed: number): BufferGeometry {
  const { noise } = kit, ease = (t: number) => Math.min(1, Math.max(0, t / 0.35));
  return kit.deform(g, (p) => {
    const { x, y } = p;
    const broad = noise(x * 1.3 + seed, y * 1.5, seed), fine = noise(x * 4.2, y * 4.6 + seed, 2.2);
    p.z -= (0.0065 * broad + 0.0028 * fine) * ease(x) * ease(w - x) * ease(h - y);
  });
}

const around = (values: number[]): [number, number] => [Math.min(...values) - 0.012, Math.max(...values) + 0.012];

/** Fläche samt Bruchkanten und den Ziegeln dahinter */
export function plaster(kit: Kit, outline: V2[], holes: V2[][], patches: Patch[], step = 0.2) {
  const broken = patches.map((p) => ragged(kit, p));
  const face = sheet(kit, outline, [...holes, ...broken].map((h) => [...h].reverse()), step);
  const edges = broken.map((o) => kit.paint(rim(o, [0, -THICK]), { wear: 0.9 }));
  // Nur so groß wie der Fleck: Größer ragte die Rückseite neben dem Fenster in die Öffnung.
  const bricks = broken.map((o) => {
    const [x0, x1] = around(o.map(([x]) => x)), [y0, y1] = around(o.map(([, y]) => y));
    return kit.place(sheet(kit, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], [], 0.3), { at: [0, 0, -THICK] });
  });
  return { face, edges, bricks };
}
