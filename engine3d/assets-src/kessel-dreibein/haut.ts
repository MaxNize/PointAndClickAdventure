// Haut auf dem Sud: helle Schlieren, die der Rührlöffel gezogen hat, und Wellen, die nur in den Normalen stecken. Ohne sie liegt die
// Oberfläche als ebener Spiegel da, und die tiefe Sonne macht sie in der Standardkamera weiß. Leuchtendes nimmt keinen Schatten
// an, deshalb hilft kein Schirm. Die Normalen kippen von der Sonne weg zur Klasse, wie bei den Brandflecken (vorfuehrtisch/brand.ts).
import { BufferAttribute, BufferGeometry } from "three";
import type { Kit, V2 } from "../kit/index.ts";
import { LEVEL } from "./pot.ts";

/** Höhe und Halbmesser. `tilt`: mittlere Neigung der Normalen in Grad, `wave` ihr Ausschlag, `away` die Richtung von der Sonne weg (x, z) */
export const SKIN = { y: LEVEL + 0.003, r: 0.311, tilt: 36, wave: 13, away: [0.287, 0.958] as V2 } as const;
type Point = readonly [x: number, z: number, streak: number];

/** Normale der Welle an dieser Stelle */
export function waveNormal(kit: Pick<Kit, "noise">, x: number, z: number): [number, number, number] {
  const swing = (k: number) => 2 * (kit.noise(x * 19 + k, 3, z * 27 + k) * 0.7 + kit.noise(x * 47 + k, 5, z * 60 + k) * 0.3) - 1;
  const lean = ((SKIN.tilt + SKIN.wave * Math.max(-1, Math.min(1, swing(0) * 1.6))) * Math.PI) / 180, turn = Math.atan2(SKIN.away[1], SKIN.away[0]) + swing(20) * 0.5;
  return [Math.sin(lean) * Math.cos(turn), Math.cos(lean), Math.sin(lean) * Math.sin(turn)];
}

/** Zwei Netze ohne Fuge: der blaue Sud und darin die hellen Schlieren. Die Grenze läuft glatt durch die Dreiecke. */
export function skin(kit: Kit): { brew: BufferGeometry; streaks: BufferGeometry } {
  const rings = 26, around = 72;
  // Über 0 ist Schliere. Gemessen wird in Winkel und Abstand auf einer Spirale, das zieht die Adern um die Mitte. Sie schwellen an und reißen ab
  const streak = (x: number, z: number): number => {
    const q = Math.hypot(x, z), a = Math.atan2(z, x) + 7 * q + 0.9 * kit.noise(x * 9, 1, z * 9), u = Math.cos(a) * 1.7, v = Math.sin(a) * 1.7;
    return Math.min(0.09, 0.5 * (kit.noise(u * 1.9 + 4, q * 14, v * 1.9) - 0.42)) * Math.min(1, q / 0.05) - Math.abs(kit.noise(u, q * 26, v) - 0.5);
  };
  const at = (i: number, j: number): Point => { const q = (SKIN.r * i) / rings, a = ((j + (i % 2) / 2) / around) * 2 * Math.PI, x = Math.cos(a) * q, z = Math.sin(a) * q; return [x, z, streak(x, z)]; };
  const parts: [Point[], Point[]] = [[], []], cut = (a: Point, b: Point): Point => { const t = a[2] / (a[2] - b[2]); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, 0]; };
  const add = (tri: readonly Point[]) => {
    for (const [side, out] of parts.entries()) {
      const inside = (p: Point) => (side === 1 ? p[2] > 0 : p[2] <= 0), ring = tri.flatMap((p, k) => { const n = tri[(k + 1) % 3]!; return [...(inside(p) ? [p] : []), ...(inside(p) !== inside(n) ? [cut(p, n)] : [])]; });
      for (let k = 1; k + 1 < ring.length; k++) out.push(ring[0]!, ring[k]!, ring[k + 1]!);
    }
  };
  for (let i = 0; i < rings; i++) for (let j = 0; j < around; j++) {
    const a = at(i, j), b = at(i, j + 1), c = at(i + 1, j), d = at(i + 1, j + 1);
    if (i === 0) add([a, d, c]);
    else if (i % 2) { add([a, d, c]); add([a, b, d]); }
    else { add([a, b, c]); add([b, d, c]); }
  }
  const [brew, streaks] = parts.map((points) => {
    const g = new BufferGeometry(), slot = new Map<string, number>(), list: Point[] = [], index = points.map((p) => { const key = `${p[0].toFixed(6)}/${p[1].toFixed(6)}`; if (!slot.has(key)) { slot.set(key, list.length); list.push(p); } return slot.get(key)!; });
    g.setAttribute("position", new BufferAttribute(new Float32Array(list.flatMap(([x, z]) => [x, SKIN.y, z])), 3));
    g.setAttribute("normal", new BufferAttribute(new Float32Array(list.flatMap(([x, z]) => waveNormal(kit, x, z))), 3));
    g.setAttribute("uv", new BufferAttribute(new Float32Array(list.flatMap(([x, z]) => [x, z])), 2));
    g.setIndex(index);
    kit.paint(g, { tone: 0 });
    g.userData.painted = true;
    return g;
  });
  return { brew: brew!, streaks: streaks! };
}
