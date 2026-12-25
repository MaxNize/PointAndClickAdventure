// Steinmetzarbeit des Gangs: einzelne Quader, Sockelwerk, Schildbögen über den Fenstern, Portale. Jeder Stein ist ein eigenes
// Stück mit eigenem Ton. Gleiche Familie wie der Prüfungssaal nebenan, nur schlanker.
import type { BufferGeometry } from "three";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { BAY, DADO, PILLAR } from "./measures.ts";

export function block(kit: Kit, size: V3, at: V3, tone: number, bevel = 0.011): BufferGeometry {
  return kit.paint(kit.place(kit.bevelBox(...size, { bevel, segments: 1, rim: 0 }), { at }), { tone, wear: 0.14 });
}

/** Sockel einer Wand (Ansicht von innen) zwischen `from` und `to`: Fußschicht, zwei Lagen, Gurt */
export function plinth(kit: Kit, from: number, to: number, seed: string): BufferGeometry[] {
  const random = kit.rng(`sockel-${seed}`), out: BufferGeometry[] = [], rows = Math.floor(DADO.top / DADO.course);
  for (let row = 0; row < rows; row++) {
    for (let x = from - (row % 2) * DADO.stone * 0.45 - random() * 0.08; x < to;) {
      const w = DADO.stone * (0.8 + random() * 0.55), a = Math.max(from, x), b = Math.min(to, x + w), proud = (row ? 0.024 : 0.05) + random() * 0.006;
      if (b - a > 0.04) out.push(block(kit, [b - a - 0.005, DADO.course - 0.005, 0.1], [(a + b) / 2, DADO.course * (row + 0.5), proud - 0.05], (row ? -0.4 : -0.65) + random() * 0.5));
      x += w;
    }
  }
  return [...out, block(kit, [to - from, 0.05, 0.12], [(from + to) / 2, DADO.top + 0.015, 0], -0.15, 0.018)];
}

/** Schildbogen eines Jochs über den Kämpfern der Pfeiler: Keilsteine in zwei Schichten mit einer Kehle voll Schatten */
export function archStones(kit: Kit, x: number, seed: number): BufferGeometry[] {
  const random = kit.rng(`schildbogen-${seed}`), rx = BAY / 2 - 0.13, ry = 0.98, count = 15;
  const on = (t: number, grow: number): V2 => [Math.cos(t) * (rx + grow), Math.sin(t) * (ry + grow)];
  return Array.from({ length: count }, (_, i) => {
    const t0 = (Math.PI * i) / count + 0.004, t1 = (Math.PI * (i + 1)) / count - 0.004, tone = -0.35 + random() * 0.5, key = i === 7 ? 0.025 : 0;
    return [[0, 0.1, 0.1], [0.075, 0.13, 0.15]].map(([low, high, deep]) => {
      const line = (g: number) => [0, 0.5, 1].map((k) => on(t0 + (t1 - t0) * k, g));
      const g = kit.extrude([...line(low - key).reverse(), ...line(high)].reverse(), { depth: deep + key + random() * 0.006, bevel: 0.009, segments: 1, rim: 0 });
      return kit.paint(kit.place(g, { at: [x, PILLAR.capital + 0.1, -0.02] }), { tone, wear: 0.12 });
    });
  }).flat();
}

/** Gewände einer Tür in der Ansicht der Wand, Sturz und Kehle darüber */
export function portal(kit: Kit, x: number, half: number, height: number): BufferGeometry[] {
  const random = kit.rng(`portal-${x}`), out: BufferGeometry[] = [];
  for (const side of [-1, 1]) for (let i = 0; i < 7; i++) {
    const h = height / 7, w = i % 2 ? 0.24 : 0.17;
    out.push(block(kit, [w, h - 0.005, 0.13], [x + side * (half + w / 2), h * (i + 0.5), 0.02], -0.35 + random() * 0.45));
  }
  return [...out, block(kit, [half * 2 + 0.5, 0.24, 0.16], [x, height + 0.12, 0.03], -0.1), block(kit, [half * 2 + 0.62, 0.06, 0.22], [x, height + 0.27, 0.05], -0.2, 0.018)];
}
