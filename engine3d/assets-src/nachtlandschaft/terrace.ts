// Terrasse vor dem Tor: Platten im Mondlicht, warmer Schein aus der Halle, Brüstung mit zwei Laternen, Treppe zum Weg
import type { BufferGeometry } from "three";
import type { Kit, V3 } from "../kit/index.ts";
import { hex, ink, mix, moonlit, quads } from "./ink.ts";
import { smooth, TERRACE } from "./plan.ts";

type Quad = readonly [V3, V3, V3, V3];
const T = TERRACE, LAMP = { x: 1.52, z: -3.12, y: 1.02 };
const STONE = hex("#2b2146"), MOON = hex("#8f81ba"), JOINT = hex("#130d22"), WARM = hex("#d98a52");
/** Licht aus der Halle fällt als Trapez hinaus, um die Laternen liegt ein eigener Schein. */
const warmth = ([x, , z]: V3): number => {
  const out = T.back - z, door = smooth(1.42 + 0.3 * out, 0.85 + 0.2 * out, Math.abs(x)) * Math.exp(-out / 1.5) * 0.7;
  return Math.max(door, 0.62 * Math.max(0, 1 - Math.hypot(Math.abs(x) - LAMP.x, z - LAMP.z) / 1.05) ** 1.4);
};
const stone = (p: V3, n: V3, tone = 1) => mix(mix(STONE, MOON, moonlit(n) ** 1.4 * 0.62).map((v) => v * tone) as unknown as ReturnType<typeof hex>, WARM, warmth(p) * (n[1] > 0.5 || n[2] > 0.5 ? 1 : 0.5));

export function terrace(kit: Kit): { painted: BufferGeometry[]; lights: BufferGeometry[] } {
  const random = kit.rng("platten"), painted: BufferGeometry[] = [], lights: BufferGeometry[] = [], depth = T.back - T.front, rows = 6;
  painted.push(ink(quads([[[-T.half, -0.014, T.back + 0.02], [T.half, -0.014, T.back + 0.02], [T.half, -0.014, T.front], [-T.half, -0.014, T.front]]]), () => JOINT));
  for (let r = 0; r < rows; r++) {
    const z0 = T.back - (depth * r) / rows - 0.008, z1 = T.back - (depth * (r + 1)) / rows + 0.008;
    for (let x = -T.half - random() * 0.4; x < T.half; ) {
      const w = 0.48 + random() * 0.34, a = Math.max(-T.half, x) + 0.008, b = Math.min(T.half, x + w) - 0.008, y = (random() - 0.5) * 0.006, tone = 0.86 + random() * 0.28, m = (a + b) / 2;
      if (b - a > 0.05) painted.push(ink(quads(Math.abs(m) < 1.7 ? [[[a, y, z0], [m, y, z0], [m, y, z1], [a, y, z1]], [[m, y, z0], [b, y, z0], [b, y, z1], [m, y, z1]]] : [[[a, y, z0], [b, y, z0], [b, y, z1], [a, y, z1]]]), (p, n) => stone(p, n, tone)));
      x += w;
    }
  }
  const steps = Array.from({ length: T.steps }, (_, i): Quad[] => { const y = -T.riser * i, z = T.front - T.tread * i, w = T.stairs; return [[[-w, y, z], [w, y, z], [w, y, z - T.tread], [-w, y, z - T.tread]]]; }).flat();
  painted.push(ink(quads(steps.slice(1)), (p, n) => stone(p, n, 0.92)), ink(quads([steps[0]]), (p, n) => stone(p, n, 1.12)));
  const block = (w: number, h: number, d: number, at: V3, bevel = 0.012) => ink(kit.place(kit.bevelBox(w, h, d, { bevel, segments: 1, rim: 0 }), { at }), (p, n) => stone(p, n, 0.9));
  for (const s of [-1, 1]) {
    const long = T.half - LAMP.x - 0.17, mid = s * (LAMP.x + 0.17 + long / 2);
    painted.push(block(long, 0.09, 0.2, [mid, 0.045, LAMP.z]), block(long, 0.075, 0.24, [mid, 0.545, LAMP.z], 0.02));
    for (let i = 0; i < 10; i++) { const x = s * (LAMP.x + 0.17 + (long * (i + 0.5)) / 10), near = i < 3; painted.push(ink(kit.place(kit.lathe(near ? [[0.048, 0.09], [0.036, 0.13], [0.066, 0.225], [0.05, 0.33], [0.03, 0.42], [0.046, 0.51]] : [[0.045, 0.09], [0.066, 0.225], [0.03, 0.42], [0.046, 0.51]], { segments: near ? 7 : 5, bevel: 0, crease: 60 }), { at: [x, 0, LAMP.z] }), (p, n) => stone(p, n, 0.95))); }
    // Pfosten mit Laterne: Sockel, Schaft, Deckplatte, darauf Bodenring, vier Stäbe, Hut mit Knauf
    const iron = (g: BufferGeometry, y: number) => ink(kit.place(g, { at: [s * LAMP.x, y, LAMP.z] }), (_, n) => mix(hex("#1a1230"), MOON, moonlit(n) ** 1.6 * 0.6));
    painted.push(block(0.36, 0.12, 0.36, [s * LAMP.x, 0.06, LAMP.z]), block(0.27, 0.56, 0.27, [s * LAMP.x, 0.4, LAMP.z]), block(0.36, 0.08, 0.36, [s * LAMP.x, 0.72, LAMP.z], 0.02));
    painted.push(iron(kit.lathe([[0.075, 0], [0.05, 0.03], [0.05, 0.07], [0.095, 0.085], [0.095, 0.1], [0, 0.1]], { segments: 6, bevel: 0, crease: 30 }), 0.76), iron(kit.lathe([[0.125, 0], [0.12, 0.018], [0.05, 0.085], [0.02, 0.1], [0.026, 0.125], [0, 0.145]], { segments: 6, bevel: 0, crease: 30 }), 1.1));
    for (let k = 0; k < 6; k++) { const a = (k / 6) * 2 * Math.PI; painted.push(iron(kit.place(kit.bevelBox(0.011, 0.25, 0.011, { bevel: 0 }), { at: [Math.sin(a) * 0.093, 0.125, Math.cos(a) * 0.093] }), 0.855)); }
    lights.push(kit.place(kit.lathe([[0, 0], [0.074, 0], [0.086, 0.24], [0, 0.24]], { segments: 6, bevel: 0, crease: 30 }), { at: [s * LAMP.x, 0.862, LAMP.z] }));
  }
  return { painted, lights };
}
