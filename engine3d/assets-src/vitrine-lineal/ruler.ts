// Das Lineal in der Ebene z = 0, Blick nach +Z: 1,3 m Buchsbaum mit Messingkanten, Teilung 870 bis 990, ein Läufer steht auf
// der Basislinie 930, dort läuft der rote Faden an. Dazu das Pult mit Samtpfeifen und zwei Haltern.
import type { BufferGeometry, Mesh } from "three";
import type { Kit, V2, V3 } from "../kit/index.ts";
import { border, walnut } from "../kit/joinery.ts";
import { shade } from "../kit/showcase.ts";
import { oblong, sheet } from "../kit/showcaseParts.ts";
import { finish, type Soup } from "../kit/solid.ts";
import { facesFront } from "../kit/statue.ts";

const L = 1.3, H = 0.19, T = 0.018, STEP = 0.1;

export function ruler(kit: Kit): Mesh[] {
  const plate = kit.uv(kit.extrude(oblong(L, H), { depth: T, bevel: 0.002, rim: 0, segments: 1 }), "grain", { along: "x" }), quiet = (g: BufferGeometry) => kit.paintWear(g, { amount: 0.15, dirt: 0.12 });
  const inlay = (x: number, y: number, w: number, h: number) => kit.place(facesFront(kit.bevelBox(w, h, 0.002, { bevel: 0 })), { at: [x, y, T] });
  const ticks = Array.from({ length: 61 }, (_, i) => { const l = i % 10 === 0 ? 0.056 : i % 5 ? 0.024 : 0.04; return inlay((i - 30) * (STEP / 5), H / 2 - 0.016 - l / 2, i % 5 ? 0.003 : 0.0048, l); });
  const digits = Array.from({ length: 7 }, (_, i) => ({ value: 870 + i * 20, mesh: kit.place(facesFront(kit.text7(String(870 + i * 20), { height: 0.04, depth: 0.002, weight: 0.16, bevel: 0 })), { at: [(i - 3) * STEP * 2 * 0.985, -0.066, T - 0.0006] }) }));
  // Messing: Einlage an beiden Längskanten, Endkappen mit Schraube, Läufer mit Fenster und Rändelknopf
  const cap = (s: number) => [kit.place(sheet(kit, oblong(0.034, H + 0.008), T + 0.006, 0.002), { at: [s * (L / 2 - 0.013), 0, -0.002] }), kit.place(kit.head({ radius: 0.007, style: "flat", segments: 10 }), { up: [0, 0, 1], at: [s * (L / 2 - 0.013), 0, T + 0.0035] })];
  const slider = [kit.place(kit.extrude({ outline: oblong(0.148, H + 0.022), holes: [([[-0.06, -0.074], [0.06, -0.074], [0.06, 0.072], [-0.06, 0.072]] as V2[]).reverse()] }, { depth: 0.007, bevel: 0.0015, segments: 1, rim: 0 }), { at: [0, 0, T + 0.001] }), kit.place(border(0.144, H + 0.018, 0.003, 0.0016), { at: [0, 0, T + 0.0078] }),
    ...[-1, 1].map((s) => kit.place(sheet(kit, oblong(0.148, 0.006), T + 0.006), { at: [0, s * (H / 2 + 0.008), 0] })), kit.place(kit.lathe([[0, 0], [0.006, 0], [0.006, 0.005], [0.0125, 0.006], [0.0125, 0.013], [0.009, 0.016], [0, 0.016]], { segments: 12, bevel: 0, crease: 30 }), { at: [0, H / 2 + 0.011, T / 2] })];
  const pins: V3[] = [[-L / 2 - 0.022, -0.086, 0], [L / 2 + 0.022, 0.03, 0]], pin = kit.place(kit.lathe([[0, -0.016], [0.005, -0.016], [0.005, 0.028], [0.011, 0.03], [0.009, 0.038], [0, 0.041]], { segments: 10, bevel: 0 }), { rotate: [90, 0, 0] });
  const thread = kit.tube(pins.map(([x, y]): V3 => [x, y, 0.0275]), 0.0036, { radial: 6 });
  return [
    kit.mesh(kit.paint(kit.paintWear(plate, { amount: 0.5, dirt: 0.2 }), { tone: 0.35, wear: 0.78 }), "holz"), ...[...ticks, ...digits.filter((d) => d.value !== 930).map((d) => d.mesh)].map((g) => kit.mesh(g, "gummi")),
    ...[...digits.filter((d) => d.value === 930).map((d) => d.mesh), inlay(0, H / 2 - 0.044, 0.0075, 0.06), thread].map((g) => kit.mesh(kit.paintWear(g, { amount: 0 }), "lack-rot")),
    ...[inlay(0, H / 2 - 0.007, L - 0.06, 0.006), inlay(0, 0.007 - H / 2, L - 0.06, 0.006), ...[-1, 1].flatMap(cap)].map((g) => kit.mesh(quiet(g), "messing")),
    // Der Läufer liegt in der Spiegelrichtung der Saallampe, blank wäre er ein weißer Fleck
    ...slider.map((g) => kit.mesh(kit.paint(kit.paintWear(g, { amount: 0.25, dirt: 0.5 }), { dirt: 0.9 }), "messing")), ...pins.map((p) => kit.mesh(kit.place(pin, { at: p }), "messing")),
  ];
}

/** Umriss des Pults von der Seite [z, y], vorn unten beginnend: Lippe, Schräge, First, Rücken. */
const DESK: V2[] = [[0.268, 0], [0.272, 0.018], [0.262, 0.03], [0.125, 0.092], [-0.012, 0.1535], [-0.148, 0.215], [-0.17, 0.217], [-0.182, 0.205], [-0.212, 0]];
/** Neigung der Schräge und ihr Mittelpunkt, dort liegt das Lineal. */
export const SLOPE = Math.atan2(0.215 - 0.03, 0.262 + 0.148), REST: V2 = [0.057, 0.1245];

export function desk(kit: Kit): Mesh[] {
  // Samt in Pfeifen von unten vorn über den First bis unten hinten
  const wide = 1.4, rolls = 16, soup: Soup = { points: [], index: [] }, puff = [0, 0.72, 1, 0.72], columns = rolls * 4 + 1, normal = DESK.map((_, k): V2 => { const a = DESK[Math.max(0, k - 1)], b = DESK[Math.min(DESK.length - 1, k + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; });
  DESK.forEach(([z, y], k) => { for (let i = 0; i < columns; i++) { const high = puff[i % 4] * (k === 0 || k === DESK.length - 1 ? 0.004 : 0.013) - 0.012; soup.points.push(-wide / 2 + (wide * i) / (columns - 1), y + normal[k][1] * high, z + normal[k][0] * high); } });
  for (let k = 0; k < DESK.length - 1; k++) for (let i = 0; i < columns - 1; i++) { const a = k * columns + i, b = a + columns; soup.index.push(a, a + 1, b + 1, a, b + 1, b); }
  const velvet = shade(kit, finish(soup, { crease: 75 }), -0.9);
  // Wangen aus Nussbaum, Messinghalter greifen unter die Unterkante des Lineals
  const cheek = kit.extrude(DESK.map(([z, y]): V2 => [-z, y]), { depth: 0.018, bevel: 0.003, segments: 1, rim: 0, center: true }), hook = kit.extrude([[-0.03, 0], [0.012, 0], [0.012, 0.034], [0.002, 0.04], [0, 0.034], [0, 0.007], [-0.03, 0.007]], { depth: 0.03, bevel: 0.001, segments: 1, rim: 0, center: true });
  const [sin, cos] = [Math.sin(SLOPE), Math.cos(SLOPE)], low = H / 2 + 0.003;
  return [
    kit.mesh(velvet, "samt"), ...[-1, 1].map((s) => kit.mesh(walnut(kit, kit.place(cheek, { rotate: [0, 90, 0], at: [s * (wide / 2 + 0.007), 0, 0] }), -0.35), "holz-dunkel")),
    ...[-0.42, 0.42].map((x) => kit.mesh(kit.place(hook, { at: [x, REST[1] - low * sin - 0.004 * cos, REST[0] + low * cos - 0.004 * sin], rotate: [(SLOPE * 180) / Math.PI, -90, 0] }), "messing")),
  ];
}
