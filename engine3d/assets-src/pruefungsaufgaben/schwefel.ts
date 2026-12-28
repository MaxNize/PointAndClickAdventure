// Der Schwefel in jedem Stand der Aufgabe. Alles liegt um die Mitte der rechten Schale, `FLOOR` ist ihr Boden. Fest ist er gemalt (`bild`), damit er
// im silbernen Licht gelb bleibt, ebenso weich. Nur das reine Stück leuchtet schwach. Je Form ein `pivot:` am Schalenboden: Dort schrumpft und wächst sie (beigabe.json).
import type { BufferGeometry, Object3D } from "three";
import { rng } from "../kit/paint.ts";
import type { V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { FLOOR, OVAL, RIGHT, RIM } from "./masse.ts";

const own = (g: BufferGeometry): BufferGeometry => Object.assign(g, { userData: { ...g.userData, painted: true } });
type Tones = { dark: string; mid: string; light: string; dust: string };
export const RAW: Tones = { dark: "#4e3c10", mid: "#b8961c", light: "#ecd445", dust: "#d6c987" };
const DEAD: Tones = { dark: "#1d1916", mid: "#625e5c", light: "#9a9692", dust: "#a7a29a" };
/** Gemaltes Licht: oben und zur linken Seite hell, unten und am Schalenboden dunkel, dazu matter Staub */
export function painted(kit: Kit, g: BufferGeometry, { dark, mid, light, dust }: Tones, seed: number, floor = 0): BufferGeometry {
  const up = (y: number) => Math.min(1, Math.max(0.25, (y - floor - 0.004) / 0.045));
  kit.paintColor(g, dark, { occlusion: 1 });
  kit.paintColor(g, mid, { where: ([, y], [a, b, c]) => up(y) * (0.55 + 0.4 * b + 0.25 * c - 0.2 * a) });
  kit.paintColor(g, light, { where: ([, y], [a, b, c]) => up(y) * Math.max(0, 0.9 * b - 0.35 * a + 0.12 * c - 0.18) });
  return own(kit.paintColor(g, dust, { where: ([x, y, z], [, b]) => 0.55 * Math.max(0, b) * Math.max(0, kit.noise(x * 70, y * 70 + seed, z * 70) - 0.5) * 2 }));
}
/** Kantiger Brocken: ein Kristall mit wenigen Flächen, von Rauschen verbeult */
export function chunk(kit: Kit, [x, y, z]: V3, r: number, h: number, seed: number): BufferGeometry {
  const g = kit.deform(kit.lathe([[0, -h], [r * 0.72, -h * 0.72], [r, 0.05 * h], [r * 0.66, h * 0.74], [0, h]], { segments: 6, bevel: 0, crease: 5 }), (p) => { p.multiplyScalar(0.72 + 0.6 * kit.noise(p.x * 26 + seed * 3, p.y * 26, p.z * 26)); });
  return kit.place(g, { at: [x, y, z], rotate: [seed * 47, seed * 71, seed * 29] });
}

/** Fest: ein Haufen matter Brocken, dazwischen Krümel */
export function raw(kit: Kit): Object3D {
  const random = rng("pruefung/schwefel"), big: [V3, number, number][] = [[[-0.03, 0.03, 0.012], 0.034, 0.036], [[0.036, 0.029, 0.02], 0.031, 0.032], [[0.005, 0.03, -0.036], 0.034, 0.034], [[0.006, 0.066, 0], 0.031, 0.036], [[-0.062, 0.024, -0.018], 0.022, 0.022], [[0.068, 0.023, -0.014], 0.021, 0.022], [[0.004, 0.02, 0.055], 0.021, 0.02]];
  const crumbs = Array.from({ length: 34 }, (_, i): BufferGeometry => { const a = i * 2.39996, q = 0.05 + 0.042 * random(), r = 0.0035 + 0.007 * random() ** 2; return chunk(kit, [Math.cos(a) * q, 0.004 + r + 0.22 * Math.max(0, q - 0.064), Math.sin(a) * q * OVAL], r, r, i + 9); });
  return kit.mesh(painted(kit, kit.merge(...big.map(([at, r, h], i) => chunk(kit, at, r, h, i + 1)), ...crumbs), RAW, 3), "bild");
}

/** Misslungen: ein einziger grauer Brocken, rissig, in den Rissen noch ein Rest Gelb */
export function lump(kit: Kit): Object3D {
  const crack = (x: number, y: number, z: number) => Math.min(...[1, 2].map((k) => Math.abs(kit.noise(x * 22 * k + 3, y * 22 * k, z * 22 * k + k * 7) - 0.5) / k));
  const ball = kit.lathe(kit.curve([[0, 0.002], [0.05, 0.003], [0.082, 0.022], [0.086, 0.044], [0.06, 0.078], [0.026, 0.094], [0, 0.096]], 7), { segments: 72, bevel: 0 });
  const g = kit.deform(ball, (p) => { const k = 0.84 + 0.36 * kit.noise(p.x * 15 + 5, p.y * 15, p.z * 15) - 0.1 * Math.max(0, 1 - crack(p.x, p.y, p.z) / 0.045); p.x *= k; p.z *= k * OVAL; p.y = Math.max(0.001, p.y * k); });
  painted(kit, g, DEAD, 8);
  kit.paintColor(g, "#7d6a22", { where: ([x, y, z]) => 0.35 * Math.max(0, 1 - crack(x, y, z) / 0.07) });
  return kit.mesh(own(kit.paintColor(g, "#120e0c", { where: ([x, y, z]) => 1.1 * Math.max(0, 1 - crack(x, y, z) / 0.055) })), "bild");
}

/** Weich: zäh wie Honig, mit Falten vom Rühren und zwei Blasen */
export function honey(kit: Kit): Object3D[] {
  const wave = (x: number, z: number) => { const r = Math.hypot(x, z), a = Math.atan2(z, x); return 0.0045 * Math.sin(r * 150 - a * 2) * Math.exp(-(((r - 0.045) / 0.035) ** 2)); };
  const body = kit.deform(kit.lathe(kit.curve([[0, 0.036], [0.04, 0.036], [0.08, 0.031], [0.1, 0.026], [0.103, 0.022], [0.06, 0.004], [0, 0.003]], 6), { segments: 64, bevel: 0 }), (p) => { if (p.y > 0.0255) p.y += wave(p.x, p.z); p.z *= OVAL; });
  const bubble = (x: number, z: number, r: number) => kit.place(kit.lathe([[0, -r * 0.3], [r, -r * 0.3], [r * 0.96, r * 0.25], [r * 0.7, r * 0.68], [r * 0.36, r * 0.9], [0, r * 0.95]], { segments: 22, bevel: 0, crease: 80 }), { at: [x, 0.034, z] });
  // Dunklere Schlieren: am Rand, wo die Masse dünn ist, und in der Falte vom Rühren
  const streak = (points: V3[], thick: number) => kit.tube(points, thick, { radial: 6, bend: 0.01, taper: (t) => 0.35 + 1.3 * Math.sin(Math.PI * t) }), edge = kit.tube(kit.circle(0.0995, 60).map(([x, z]): V3 => [x, 0.026, z * OVAL]), 0.0027, { closed: true, radial: 7 });
  const swirl = streak(Array.from({ length: 34 }, (_, i): V3 => { const t = i / 33, a = 0.6 + t * 8.2, r = 0.012 + 0.066 * t; return [Math.cos(a) * r, 0.0345 + wave(Math.cos(a) * r, Math.sin(a) * r) - 0.004 * t, Math.sin(a) * r * OVAL]; }), 0.0019);
  // Gemalt: Als Leuchtmaterial spiegelte die flache Masse aus der Dialogkamera das weiße Fenster statt gelb zu sein
  const light = (g: BufferGeometry, [deep, warm, bright]: readonly [string, string, string]) => own(kit.paintColor(kit.paintColor(kit.paintColor(g, deep), warm, { where: ([x, , z]) => 1.25 - Math.hypot(x, z / OVAL) / 0.12 }), bright, { where: (_, [a, , c]) => Math.max(0, 0.12 - 3.4 * a + 1.2 * c) }));
  return [
    kit.mesh(light(body, ["#8f4c08", "#dd9317", "#ffd45c"]), "bild", { castShadow: false }), kit.mesh(light(kit.merge(edge, swirl), ["#7a3705", "#b4620c", "#d98a1e"]), "bild", { castShadow: false }),
    kit.mesh(light(kit.merge(bubble(-0.036, 0.02, 0.021), bubble(0.03, -0.03, 0.015)), ["#a35a0a", "#eaa62c", "#ffe48a"]), "bild", { castShadow: false }),
  ];
}

const flake = (kit: Kit, at: V3, r: number, turn: number) => kit.place(kit.deform(kit.lathe([[0, 0.0022], [r, 0], [0, -0.002]], { segments: 7, bevel: 0 }), (p) => { p.x *= 1 + 0.6 * kit.noise(turn, p.z * 90, 2); }), { at, rotate: [0, turn, 0] });
/** Was nicht hineingehört, schwimmt noch in der weichen Masse */
export function cloudy(kit: Kit): Object3D {
  const random = rng("pruefung/truebe");
  return kit.mesh(kit.paint(kit.merge(...Array.from({ length: 30 }, (_, i) => { const q = 0.012 + 0.078 * Math.sqrt((i + 0.5) / 30), a = i * 2.39996; return flake(kit, [Math.cos(a) * q, 0.0385 - 9 * Math.max(0, q - 0.05) ** 2 * 0.4, Math.sin(a) * q * OVAL], 0.004 + 0.007 * random() ** 2, random() * 180); })), { tone: -0.6, dirt: 0.6 }), "gusseisen", { castShadow: false });
}
/** Abgesetzter Schmutz am Rand vorn rechts, um seine eigene Mitte gebaut */
export const DIRT: V3 = [0.084, 0.034, 0.05];
export function dirt(kit: Kit): Object3D {
  const random = rng("pruefung/satz"), bits = Array.from({ length: 26 }, (_, i) => { const a = ((-12 + i * 3.6) * Math.PI) / 180, q = 0.098 + 0.016 * random(), r = 0.005 + 0.007 * random(); return chunk(kit, [Math.cos(a) * q - DIRT[0], 0.03 + (q - 0.1) * 0.75 + r * 0.4 - DIRT[1], Math.sin(a) * q * OVAL - DIRT[2]], r, r * 0.7, i + 50); });
  return kit.mesh(painted(kit, kit.merge(...bits), { dark: "#15110f", mid: "#57504b", light: "#8b837a", dust: "#6f695f" }, 5, -0.05), "bild");
}

/** Reine Kristalle: Fuß, Drehung, Halbmesser, Höhe. Der erste ist der große. */
const CRYSTALS: [V3, V3, number, number][] = [[[0, 0.002, 0], [4, 12, -5], 0.031, 0.108], [[-0.034, 0.002, 0.016], [8, 40, 24], 0.02, 0.066], [[0.036, 0.002, 0.012], [6, 70, -26], 0.022, 0.07], [[0.012, 0.002, 0.036], [30, 15, -8], 0.016, 0.046], [[-0.014, 0.002, -0.03], [-22, 30, 10], 0.019, 0.07], [[0.05, 0.002, -0.022], [-14, 5, -38], 0.014, 0.044]];
export function pure(kit: Kit): Object3D {
  const prism = (r: number, h: number) => kit.lathe([[0, 0], [r * 0.72, 0], [r, h * 0.24], [r * 0.9, h * 0.66], [0, h]], { segments: 6, bevel: 0, crease: 5 });
  return kit.mesh(kit.merge(...CRYSTALS.map(([at, rotate, r, h]) => kit.place(prism(r, h), { at, rotate }))), "leuchten-kristall");
}
/** Goldene Adern auf den Kanten der drei größten Kristalle */
export function veins(kit: Kit): Object3D {
  const lines = CRYSTALS.slice(0, 3).flatMap(([at, rotate, r, h], n) => [0, 2, 3, 5].slice(n ? 1 : 0).map((k) => {
    const a = (k * Math.PI) / 3, on = (q: number, y: number): V3 => [Math.cos(a) * (q + 0.0004), y, Math.sin(a) * (q + 0.0004)];
    return kit.place(kit.tube([on(r * 0.78, h * 0.05), on(r, h * 0.24), on(r * 0.9, h * 0.66), on(r * 0.12, h * 0.96)], 0.0015, { radial: 5, bend: 0 }), { at, rotate });
  }));
  return kit.mesh(kit.merge(...lines), "leuchten-gold", { castShadow: false });
}
/** Goldener Saum auf dem Schalenrand, ungleich dick, mit Zungen nach innen */
export function brim(kit: Kit): Object3D {
  const at = (a: number, r: number, y: number): V3 => [Math.cos(a) * r, y, Math.sin(a) * r * OVAL], ring = kit.circle(1, 72).map(([x, z]) => at(Math.atan2(z, x), RIM.r - 0.002, RIM.y - FLOOR + 0.0004));
  const tongues = Array.from({ length: 15 }, (_, i) => { const a = i * 0.4189 + 0.2 * kit.noise(i, 4, 2), long = 0.012 + 0.024 * kit.noise(i * 3, 1, 7); return kit.tube([at(a, RIM.r - 0.004, RIM.y - FLOOR + 0.0002), at(a + 0.02, RIM.r - 0.017, RIM.y - FLOOR - 0.003), at(a + 0.04, RIM.r - 0.019 - long * 0.7, RIM.y - FLOOR - 0.003 - long * 0.72)], 0.0021, { radial: 5, bend: 0.004, taper: (t) => 1.2 - t }); });
  const gold = kit.paintColor(kit.merge(kit.tube(ring, 0.0024, { closed: true, radial: 7 }), ...tongues), "#8c4f0e");
  // Gemalt aus demselben Grund wie die weiche Masse: Der Rand soll warm sein, nicht fensterblau
  kit.paintColor(gold, "#e9a232", { where: (_, [, b, c]) => 0.35 + 0.6 * b + 0.4 * c });
  return kit.mesh(own(kit.paintColor(gold, "#ffe0a0", { where: ([x, , z], [, b]) => Math.max(0, b - 0.55) * 1.6 * (0.35 + 0.65 * kit.noise(x * 60, 1, z * 60)) })), "bild", { castShadow: false });
}

/** Flamme des Brenners, um ihren Docht gebaut */
export const flame = (kit: Kit): Object3D => kit.mesh(kit.lathe(kit.curve([[0, 0], [0.005, 0.002], [0.0072, 0.007], [0.0045, 0.0135], [0, 0.0195]], 3), { segments: 14, bevel: 0 }), "leuchten-orange", { castShadow: false });
export const CENTER: V3 = [RIGHT, FLOOR, 0];
