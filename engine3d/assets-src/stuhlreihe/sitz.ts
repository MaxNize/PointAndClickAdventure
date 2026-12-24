// Die zehn Klappsitze. Jeder hängt an einem eigenen Gelenk, alle zusammen sind zwei Netze. Clip `klatschen`: Sie schlagen gegen die
// Lehne, jeder in seinem Takt. Er beginnt und endet in Ruhe und läuft als Schleife, solange Applaus ist.
import { AnimationClip, Quaternion, QuaternionKeyframeTrack, Vector3, type BufferGeometry } from "three";
import type { Kit } from "../kit/index.ts";
import { finish } from "../kit/solid.ts";
import { SEAT, USE } from "./stuhl.ts";

/** Neigung in Ruhe in Grad: Unbesetzt klappen Sitze hoch. Zwei durchgesessene bleiben unten, ihre Feder ist müde. */
export const REST = [78, 77, 78, 76, 0, 79, 3, 77, 78, 78] as const;
const SECONDS = 2, CLAPS = [5, 6, 5, 7, 5, 6, 5, 6, 7, 5] as const, DELAY = [0.02, 0.19, 0.09, 0, 0.13, 0.05, 0.22, 0.1, 0.03, 0.16] as const;
export const joint = (i: number): string => `sitz_${i + 1}`;

/** Zusätzliche Drehung in Grad zur Zeit t: aufklappen langsam, zuschlagen schnell, an der Lehne federt der Sitz kurz nach. */
export function clap(i: number, t: number): number {
  const n = CLAPS[i], length = (SECONDS - DELAY[i]) / n, s = (t - DELAY[i]) / length;
  if (s <= 0 || s >= n - 1e-6) return 0;
  const k = Math.floor(s), f = s - k, reach = (34 + 14 * Math.abs(Math.sin(k * 2.1 + i))) * (REST[i] > 40 ? -1 : 1);
  return reach * (f < 0.5 ? Math.sin((f / 0.5) * (Math.PI / 2)) : f < 0.8 ? 1 - ((f - 0.5) / 0.3) ** 2 : 0.13 * Math.sin(((f - 0.8) / 0.2) * Math.PI));
}

/** Sitz in Ruhe bei x = 0: Schale aus Holz, darauf das Polster mit der Mulde derer, die hier saßen. */
export function seat(kit: Kit, i: number): { wood: BufferGeometry; cloth: BufferGeometry } {
  const { width: w, depth: d } = SEAT, use = USE[i], nx = 10, nz = 9, points: number[] = [], index: number[] = [], row = nz + 1;
  const height = (u: number, v: number) => 0.012 + 0.04 * (1 - Math.abs(u) ** 5) ** 0.5 * (1 - Math.abs(v) ** 5) ** 0.5 - 0.024 * use * Math.exp(-(((Math.abs(u) - 0.3) / 0.34) ** 2 + ((v - 0.1) / 0.5) ** 2));
  for (let a = 0; a <= nx; a++) for (let b = 0; b <= nz; b++) { const u = (a / nx) * 2 - 1, v = (b / nz) * 2 - 1, front = Math.max(0, (-v - 0.45) / 0.55), k = 1 - 0.24 * front ** 2.4; points.push(u * (w / 2) * k, height(u, v), -d / 2 + (v * (d - 0.012)) / 2); }
  for (let a = 0; a < nx; a++) for (let b = 0; b < nz; b++) { const p = a * row + b, q = p + row; index.push(p, p + 1, q, q, p + 1, q + 1); }
  // Boden des Polsters, steckt in der Schale: Offene Flächen verwirren die Rechnung der Verdeckung
  const base = points.length / 3; for (const [x, z] of [[-0.4, -0.88], [0.4, -0.88], [0.46, -0.06], [-0.46, -0.06]]) points.push(x * w, 0, z * d);
  index.push(base, base + 1, base + 2, base, base + 2, base + 3);
  const pillow = kit.paint(finish({ points, index }, { crease: 70 }), { tone: 0.6 - 0.25 * use });
  kit.paint(pillow, { wear: 0.5 * use, where: ([x, , z]) => Math.max(0, 1 - Math.hypot((Math.abs(x) - 0.05) / 0.12, (z + d * 0.45) / 0.15)) }); kit.paint(pillow, { dirt: 0.35 * (1 - use), where: ([, , z]) => Math.max(0, 1 - Math.abs(z) / 0.1) });
  // Vorn runde Ecken: Hochgeklappt verschwindet die Schale so hinter den Schultern der Lehne
  const half = (w + 0.012) / 2, board = kit.extrude(kit.roundCorners([[-half, 0], [half, 0], [half, d], [-half, d]], (c) => (c > 1 ? 0.075 : 0.012), { segments: 4 }), { depth: 0.018, bevel: 0.005, segments: 1, rim: 0 });
  const pan = kit.paint(kit.paint(kit.uv(kit.place(board, { at: [0, -0.008, 0], rotate: [-90, 0, 0] }), "grain", { along: "x", offset: [i, i * 0.3] }), { wear: 0.25, tone: 0.1 }), { wear: 0.6 * use + 0.2, where: ([, , z]) => Math.max(0, 1 - Math.abs(z + d) / 0.04) });
  const [wood, cloth] = [pan, pillow].map((g) => { const out = kit.place(g, { rotate: [REST[i], 0, 0] }); out.userData.painted = true; return out; });
  return { wood, cloth };
}

export function clapClip(): AnimationClip {
  const count = SECONDS * 40 + 1, times = Array.from({ length: count }, (_, k) => k / 40), axis = new Vector3(1, 0, 0), q = new Quaternion();
  return new AnimationClip("klatschen", SECONDS, REST.map((_, i) => new QuaternionKeyframeTrack(`${joint(i)}.quaternion`, times, times.flatMap((t) => q.setFromAxisAngle(axis, (clap(i, t) * Math.PI) / 180).toArray().map((v) => Math.round(v * 1e5) / 1e5)))));
}
