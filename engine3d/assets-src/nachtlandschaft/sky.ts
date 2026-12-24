// Himmel, Mond, Sterne und Wolken
import type { BufferGeometry } from "three";
import type { Kit, V3 } from "../kit/index.ts";
import { finish } from "../kit/solid.ts";
import { hex, ink, mix } from "./ink.ts";
import { EYE, MOON, seen, SKY, smooth } from "./plan.ts";

const RAD = Math.PI / 180;
const steps = (list: readonly (readonly [to: number, step: number])[], from: number): number[] => list.reduce<number[]>((out, [to, step]) => { const a = out[out.length - 1], n = Math.round((to - a) / step); return [...out, ...Array.from({ length: n }, (_, i) => a + ((to - a) * (i + 1)) / n)]; }, [from]);

/** Die Schleier des Materials hängen an der Größe der Form. Klein gebaut und am Knoten vergrößert, werden sie breit und weich. */
export const SKY_SCALE = 7;
/** Halbkugel, um `SKY_SCALE` verkleinert. Eigene UV: eine Sternzelle des Materials (16 cm) ist hier 1,75° breit, gedreht, damit man die Reihen nicht sieht. */
export function dome(kit: Kit): BufferGeometry {
  const across = steps([[-52, 20], [-10, 7], [12, 2], [54, 7], [94, 20]], -92), up = steps([[-3, 3], [13, 2], [34, 7], [90, 14]], -6);
  const at = (a: number, e: number): V3 => [Math.sin(a * RAD) * Math.cos(e * RAD) * SKY / SKY_SCALE, Math.sin(e * RAD) * SKY / SKY_SCALE, -Math.cos(a * RAD) * Math.cos(e * RAD) * SKY / SKY_SCALE];
  const points: number[] = [], index: number[] = [], uv: number[] = [], n = across.length, cell = 0.16 / 1.75;
  for (const e of up) for (const a of across) points.push(...at(a, e));
  for (let j = 0; j + 1 < up.length; j++) for (let i = 0; i + 1 < n; i++) for (const [di, dj] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { index.push((j + dj) * n + i + di); const [a, e] = [across[i + di] * cell, up[j + dj] * cell]; uv.push(a * 0.88 - e * 0.47, a * 0.47 + e * 0.88); }
  const g = finish({ points, index, uv }, { crease: 180 }), away = (p: V3) => Math.hypot(p[0] * SKY_SCALE - MOON.at[0], p[1] * SKY_SCALE - MOON.at[1]);
  g.userData.uv = "wall";
  kit.paint(g, { tone: -1 });
  return kit.paint(g, { tone: 1, where: (p) => smooth(-3.4, 5.4, p[1] * SKY_SCALE) * (1 - 0.5 * Math.exp(-((away(p) / 2.2) ** 2)) * (p[2] < 0 ? 1 : 0)) });
}

/** Scheibe oder Sichel zum Saal hin, `turn` dreht sie im Bild. */
export function crescent(): BufferGeometry {
  const { at: [x, y, z], radius: r } = MOON, n = 34, points: number[] = [], index: number[] = [], inner = r * 0.86, shift = [0.335 * r, 0.3 * r];
  // Außenbogen und Innenbogen treffen sich in den Spitzen
  const d = Math.hypot(...shift), a0 = Math.acos((r * r + d * d - inner * inner) / (2 * r * d)), b0 = Math.PI - Math.acos((inner * inner + d * d - r * r) / (2 * inner * d)), dir = Math.atan2(shift[1], shift[0]);
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * 2 - 1, a = dir + Math.PI + t * (Math.PI - a0), b = dir + Math.PI + t * (Math.PI - b0);
    points.push(x + Math.cos(a) * r, y + Math.sin(a) * r, z, x + shift[0] + Math.cos(b) * inner, y + shift[1] + Math.sin(b) * inner, z);
  }
  for (let i = 0; i < n; i++) index.push(i * 2, i * 2 + 2, i * 2 + 3, i * 2, i * 2 + 3, i * 2 + 1);
  return finish({ points, index });
}
const disc = (c: V3, rx: number, ry: number, n: number): BufferGeometry => finish({ points: [...c, ...Array.from({ length: n }, (_, i) => { const a = (i / n) * 2 * Math.PI; return [c[0] + Math.cos(a) * rx, c[1] + Math.sin(a) * ry, c[2]]; }).flat()], index: Array.from({ length: n }, (_, i) => [0, i + 1, ((i + 1) % n) + 1]).flat() });
/** Der dunkle Teil des Monds im Erdschein und flache Meere auf der Sichel. */
export function moonFace(): BufferGeometry[] {
  const { at: [x, y, z], radius: r } = MOON;
  const seas = ([[-0.62, 0.12, 0.13, 0.17], [-0.42, -0.52, 0.19, 0.1], [-0.72, -0.22, 0.07, 0.08], [-0.06, -0.78, 0.13, 0.06], [-0.46, 0.55, 0.08, 0.1]] as const).map(([u, v, a, b]) => ink(disc([x + u * r, y + v * r, z + 0.02], a * r, b * r, 12), () => hex("#e2cfae")));
  return [ink(disc([x, y, z - 0.05], r * 0.985, r * 0.985, 30), () => hex("#322650")), ...seas];
}

/** Sterne des Originals, dazu weitere rundum. Drei Gruppen, damit sie nicht im Takt flackern. */
const DRAWN: readonly (readonly [number, number])[] = [[884, 468], [899, 540], [915, 447], [930, 596], [946, 494], [968, 430], [984, 532], [1002, 446], [1050, 560], [1068, 470], [880, 580], [962, 566], [924, 516], [868, 505], [1078, 520]];
export function stars(kit: Kit): BufferGeometry[] {
  const random = kit.rng("sterne"), groups: V3[][] = [[], [], []], sizes: number[][] = [[], [], []];
  const add = (p: V3, size: number, k: number) => { groups[k % 3].push(p); sizes[k % 3].push(size); };
  DRAWN.forEach(([x, y], i) => add(seen((x - 960) / 118, (742 - y) / 118, 38.8), [0.075, 0.052, 0.062][i % 3] + (i % 5 === 0 ? 0.03 : 0), i));
  for (let i = 0; i < 140; i++) {
    const a = (random() - 0.5) * 2 * (i < 50 ? 32 : 88) * RAD, e = (5 + random() ** 1.6 * 68) * RAD, r = 38.8, p: V3 = [Math.sin(a) * Math.cos(e) * r, Math.sin(e) * r, -Math.cos(a) * Math.cos(e) * r];
    if (Math.hypot(p[0] - MOON.at[0], p[1] - MOON.at[1]) > 2.4 && !(Math.abs(p[0]) < 4.6 && p[1] < 4.6)) add(p, 0.035 + random() ** 3 * 0.055, i);
  }
  // Raute mit eingezogenen Seiten: aus der Ferne ein Punkt, aus der Nähe ein Stern
  return groups.map((list, k) => kit.merge(list.map((p, i) => {
    const s = sizes[k][i], w = s * 0.3, star = s < 0.05 ? finish({ points: [0, s, 0, -s, 0, 0, 0, -s, 0, s, 0, 0], index: [0, 1, 2, 0, 2, 3] }) : finish({ points: [0, s * 1.35, 0, -w, w, 0, -s, 0, 0, -w, -w, 0, 0, -s * 1.35, 0, w, -w, 0, s, 0, 0, w, w, 0], index: [0, 1, 7, 1, 2, 3, 3, 4, 5, 5, 6, 7, 1, 3, 5, 1, 5, 7] });
    return kit.place(kit.place(star, { rotate: [90, 0, 0] }), { at: p, up: [EYE[0] - p[0], EYE[1] - p[1], EYE[2] - p[2]] });
  })));
}

/** Schmale Wolkenbänke: oben vom Mond gesäumt, unten dunkel. */
export function clouds(): BufferGeometry[] {
  const bank = (u: number, v: number, wide: number, high: number, seed: number, d: number): BufferGeometry => {
    const n = 26, [cx, cy, z] = seen(u, v, d), k = (EYE[2] + d) / 13.95, points: number[] = [], index: number[] = [];
    for (let i = 0; i <= n; i++) {
      const t = (i / n) * 2 - 1, body = Math.sqrt(1 - t * t), puff = 0.55 + 0.3 * Math.sin(t * 7 + seed) + 0.22 * Math.sin(t * 15 + seed * 2.3), x = cx + t * wide * k, top = cy + high * k * body * puff, low = cy - high * k * 0.32 * body * (1 + 0.3 * Math.sin(t * 9 + seed));
      points.push(x, low, z, x, (top * 0.35 + low * 0.65), z, x, top, z);
    }
    for (let i = 0; i < n; i++) for (const r of [0, 1]) { const a = i * 3 + r; index.push(a, a + 3, a + 4, a, a + 4, a + 1); }
    const g = finish({ points, index }), moon = (p: V3) => Math.exp(-((Math.hypot(p[0] - MOON.at[0], (p[1] - MOON.at[1]) * 0.8) / 2.3) ** 2));
    return ink(g, (p) => mix(mix(hex("#33234f"), hex("#46305f"), smooth(0.2, -0.3, p[1] - cy)), hex("#c9b2c4"), smooth(-0.05 * high * k, high * k * 0.75, p[1] - cy) * (0.12 + 0.72 * moon(p))));
  };
  return [bank(0.71, 1.915, 0.5, 0.075, 1, 39.1), bank(0.2, 2.0, 0.3, 0.05, 4, 39.3), bank(-0.8, 2.18, 0.42, 0.06, 2.4, 39.2), bank(1.9, 2.5, 0.9, 0.12, 5, 39.2), bank(-2.6, 2.6, 1, 0.12, 3, 39.2)];
}
