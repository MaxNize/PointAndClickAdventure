// Kragen mit Rüschen, Brosche, Namensschild, Knöpfe, Manschetten und das Klemmbrett.
import { Vector3 } from "three";
import type { Kit } from "../kit/index.ts";
import type { Rig, SkinnedPart, Weights } from "../kit/rig.ts";
import type { V3 } from "../kit/solid.ts";
import { at, BOARD, SIDES, u } from "./measures.ts";

/** Alles, was mit ihrer Seele leuchtet. Dieselbe Farbe steht in world3d/figuren/kolben.json unter `soul`. */
export const GLOW = "leuchten-kupfer" as const;
type Tone = "figur" | "figur-hell";

export function collar(kit: Kit, rig: Rig): SkinnedPart[] {
  const parts: SkinnedPart[] = [], { curve1 } = kit.sdf, add = (cloth: ReturnType<Kit["cloth"]>, tone: Tone = "figur-hell") => { const [a, b] = rig.sew(cloth); parts.push([a, tone], [b, "figur-hell"]); };
  const neck = (v: number): Weights => ({ neck: 0.75 * (1 - v), chest: 0.25 + 0.75 * v });
  // Stehkragen, oben eine gefältelte Krause
  add(kit.cloth({ u: 28, v: 3, closed: true, thick: 0.004, at: (t, v) => { const a = t * Math.PI * 2, r = 14.5 + v * v * 8; return at(Math.sin(a) * r, 219 + v * 34, Math.cos(a) * r * 0.98 + 1.5); }, skin: (_, v) => neck(v) }), "figur");
  add(kit.cloth({ u: 60, v: 2, closed: true, thick: 0.0026, at: (t, v) => { const a = t * Math.PI * 2, out = 1 - v, r = 14 + out * 5.5 + out * 1.8 * Math.sin(a * 15); return at(Math.sin(a) * r, 221 - out * 8 + Math.cos(a * 15) * out * 0.9 + (Math.cos(a) > 0 ? Math.cos(a) * out * 3 : 0), Math.cos(a) * r + 1.5); }, skin: () => neck(0) }));
  // Jabot: drei Rüschen unter der Brosche, jede schmaler
  const front = curve1([[240, 17.5], [255, 22], [270, 26.5], [290, 32.5], [306, 33.5]]);
  [[262, 24, 18], [275, 22, 15], [288, 20, 11.5]].forEach(([row, drop, half], i) => add(kit.cloth({
    u: 24, v: 3, thick: 0.0026,
    at: (t, v) => { const w = 1 - t * 2, wave = Math.sin(w * Math.PI * 3.4 + i * 1.6), y = row + v * drop * (1 - 0.22 * w * w) - 6, x = w * half * (0.42 + 0.58 * v ** 0.7); return at(x, y, front(y) + 4.4 - i * 0.7 - (x / 26) ** 2 * 9 + v * (1.6 + wave * 2.1)); },
    skin: () => ({ chest: 1 }),
  })));
  const chest = (p: V3): Weights => rig.weigh("spine", new Vector3(...p)), put = (g: Parameters<Rig["attach"]>[0], p: V3, material: SkinnedPart[1]) => parts.push([rig.attach(g, chest(p)), material]);
  // Brosche: gewölbter Stein in dunkler Fassung mit Perlrand
  const pin = at(0, 257, 27.5), face = { at: pin, up: [0, 0.18, 1] as V3 }, oval = { ...face, scale: [0.82, 1, 1] as V3 };
  put(kit.place(kit.lathe([[0, -0.003], [u(10), -0.002], [u(10), 0.001], [u(7.5), 0.0045], [u(4), 0.0062], [0, 0.0066]], { segments: 20, bevel: 0 }), oval), pin, GLOW);
  put(kit.place(kit.tube(kit.ring(u(11), 20, { axis: "y" }), 0.0024, { closed: true, radial: 6 }), oval), pin, "kupfer");
  // Namensschild: leuchtende Platte, zwei gravierte Zeilen, zwei Stifte
  const tag = at(-22, 304, 33.2), lean = [-3, -19, 1] as V3, plate = (w: number, h: number, d: number, x: number, y: number, z: number) => kit.place(kit.place(kit.bevelBox(w, h, d, { bevel: Math.min(0.0014, d * 0.3), segments: 1, rim: 0 }), { at: [x, y, z] }), { at: tag, rotate: lean });
  put(plate(u(22), u(14), 0.004, 0, 0, 0), tag, GLOW);
  put(plate(u(15), 0.0036, 0.002, 0, 0.004, 0.0018), tag, "figur"); put(plate(u(10), 0.0026, 0.002, -0.004, -0.0045, 0.0018), tag, "figur");
  // Knopfleiste bis zum Bund
  const button = kit.lathe([[0, 0], [0.0046, 0], [0.005, 0.0016], [0.003, 0.0034], [0, 0.0036]], { segments: 8, bevel: 0 }), belly = curve1([[312, 33], [330, 29.5], [360, 23.5], [395, 20.2], [404, 19.6]]);
  for (const row of [318, 334, 350, 366, 382, 398]) { const p = at(0, row, belly(row) - 0.6); put(kit.place(button, { at: p, up: [0, -0.15, 1] }), p, "figur-hell"); }
  return parts;
}

/** Aufgestellte Manschette: weitet sich zur Hand und endet gekräuselt. */
export function cuffs(kit: Kit, rig: Rig): SkinnedPart[] {
  return SIDES.flatMap(([side, s]): SkinnedPart[] => {
    const wrist = rig.at(`hand_${side}`), fore = `forearm_${side}`;
    const [a, b] = rig.sew(kit.cloth({ u: 30, v: [0, 0.4, 0.75, 1], closed: true, thick: 0.003, at: (t, v) => { const q = t * Math.PI * 2, r = 8.6 + v ** 1.4 * 5.2 + v * v * 1.1 * Math.sin(q * 9); return [wrist[0] + Math.sin(q) * u(r) + s * (1 - v) * 0.001, wrist[1] + 0.024 - v * 0.034, wrist[2] + Math.cos(q) * u(r) - (1 - v) * 0.0025]; }, skin: (_, v) => ({ [fore]: 1 - v * 0.35, [`hand_${side}`]: v * 0.35 }) }));
    const band = kit.place(kit.tube(kit.ring(u(9.6), 16, { axis: "y" }), 0.0026, { closed: true, radial: 5 }), { at: [wrist[0], wrist[1] + 0.022, wrist[2] - 0.0025] });
    return [[a, "figur-hell"], [b, "figur"], [rig.attach(band, fore), "figur"]];
  });
}

/** Klemmbrett an `prop_l`: Brett mit Kupferkante, drei Blätter mit Zeilen, Klemme. Kante, Zeilen und Klemme leuchten. */
export function board(kit: Kit, rig: Rig): SkinnedPart[] {
  const hold = rig.at("prop_l"), { width: w, height: h, thick: d } = BOARD, parts: SkinnedPart[] = [];
  const center = BOARD.center.map((v, i) => v + hold[i]) as unknown as V3;
  /** Alles liegt flach in XY mit der Schreibseite nach +Z und wird dann gedreht. */
  const add = (g: Parameters<Rig["attach"]>[0], material: SkinnedPart[1]) => parts.push([rig.attach(kit.place(g, { at: center, rotate: [0, BOARD.yaw, 0] }), "prop_l"), material]);
  const flat = (width: number, height: number, depth: number, x: number, y: number, z: number, bevel = 0.0008) => kit.place(kit.bevelBox(width, height, depth, { bevel, segments: 1, rim: 0 }), { at: [x, y, z] });
  add(kit.extrude(kit.rect(w - 0.004, h - 0.004, 0.009), { depth: d, center: true, bevel: 0.001, segments: 1, rim: 0 }), "figur-hell");
  add(kit.extrude({ outline: kit.rect(w, h, 0.0105), holes: [kit.rect(w - 0.009, h - 0.009, 0.007)] }, { depth: d + 0.0026, center: true, bevel: 0.001, segments: 1, rim: 0 }), GLOW);
  // Blätter: unten leicht versetzt, das oberste rollt sich an einer Ecke auf
  const sheet = (turn: number, z: number, curl: number) => {
    const pw = w - 0.021, ph = h - 0.026, c = Math.cos(turn), s = Math.sin(turn), leaf = kit.cloth({ u: 5, v: 7, thick: 0.0008, skin: () => ({}), at: (t, v) => { const x = (t - 0.5) * pw, y = (0.5 - v) * ph - 0.004, lift = curl * Math.max(0, t + v - 1.35) ** 1.8; return [x * c - y * s - lift * 0.5, x * s + y * c + lift * 0.5, d / 2 + z + lift]; } });
    return [leaf.outer, leaf.inner];
  };
  for (const g of [...sheet(-0.045, 0.0012, 0), ...sheet(0.03, 0.0021, 0.01), ...sheet(-0.008, 0.003, 0.055)]) add(g, "leder");
  const line = (y: number, width: number, x = 0) => add(flat(width, 0.0042, 0.0014, x - (w * 0.6 - width) / 2, y, d / 2 + 0.0037, 0), GLOW);
  line(0.036, w * 0.6); line(0.014, w * 0.56); line(-0.008, w * 0.6); line(-0.03, w * 0.34);
  // Klemme: Platte und Rolle, darüber greifen die Finger
  const top = h / 2 - 0.006;
  add(flat(0.058, 0.021, 0.004, 0, top - 0.004, d / 2 + 0.0055, 0.0012), GLOW);
  add(kit.place(kit.tube([[-0.029, 0, 0], [0.029, 0, 0]], 0.0062, { radial: 9 }), { at: [0, top + 0.007, d / 2 + 0.004] }), GLOW);
  return parts;
}
