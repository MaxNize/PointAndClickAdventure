// Was den Rahmen trägt: die Marmorstufe unten, oben zwei geschmiedete Halter an der Wand und zwei Ketten zur Bilderleiste.
import type { BufferGeometry } from "three";
import type { Kit } from "../kit/types.ts";
import { finish, type V2, type V3 } from "../kit/solid.ts";
import { facesFront } from "../kit/statue.ts";
import { moulding } from "../galerie-huelle/relief.ts";
import { FRAME, OPENING, STEP } from "./masse.ts";
import { mirrored } from "./profil.ts";

const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };
const clamp = (v: number) => Math.max(0, Math.min(1, v));
/** Laufspur: blank, wo man hineinsteigt. */
const trodden = (kit: Kit, x: number, z: number) => clamp(1.25 - Math.abs(x + 0.25) / 0.8) * (0.55 + 0.45 * kit.noise(x * 6, 2, z * 6));
/** Bilderleiste der Hülle: Oberkante und Vorstand. Dort hängen die Ketten. */
const RAIL = { top: 3.86, out: 0.062 };

/** Marmorstufe mit Flügeln unter den Pfosten, Messingkante davor. Darüber die Unterleiste des Rahmens als Schwelle. */
export function step(kit: Kit): { stone: BufferGeometry[]; brass: BufferGeometry[]; gold: BufferGeometry[]; wood: BufferGeometry[]; iron: BufferGeometry[] } {
  const { half: h, wing: w, front, middle, back, rise } = STEP, nose = 0.022, wingZ = 0.262;
  // Grundriss der Stufe in (x, −z), dann aufgerichtet. Unter der Messingkante springt der Stein zurück.
  const plan = (out: number): V2[] => [[-w, -0.0], [-w, -(wingZ - out)], [-h - 0.03, -(wingZ - out)], [-h, -(front - out)], [h, -(front - out)], [h + 0.03, -(wingZ - out)], [w, -(wingZ - out)], [w, 0]];
  const slab = (out: number, y: number, thick: number, bevel: number) => kit.place(kit.extrude(plan(out).map(([x, z]): V2 => [x, -z]).reverse(), { depth: thick, bevel, segments: 1, rim: 0 }), { at: [0, y + thick, 0], rotate: [90, 0, 0] });
  const stone = [slab(0.02, 0, rise - 0.034, 0.003), kit.refine(slab(0, rise - 0.036, 0.036, 0.007), 0.5)].map((g) => { kit.paint(g, { tone: -0.25 }); kit.paint(g, { wear: 0.55, where: ([x, y, z]) => (y > rise - 0.012 ? trodden(kit, x, z) * 0.8 : 0) }); return own(kit.paint(g, { dirt: 0.35, where: ([, y]) => clamp(1 - y / 0.05) })); });
  // Messingwinkel auf beiden Kanten, in der Mitte blank gelaufen
  const angle = (y: number, z: number, half: number, deep: number) => { const g = kit.place(moulding(2 * half, [[-nose, -0.004], [-nose, 0.0025], [-0.004, 0.0035], [0.0012, 0.001], [0.0022, -0.004], [0.0022, -deep], [-0.004, -deep]], 0.3), { at: [0, y, z] }); kit.paint(g, { dirt: 0.3, tone: 0.3, where: ([x]) => clamp(Math.abs(x) / half - 0.3) }); return own(kit.paint(g, { wear: 0.95, dirt: 0.02, where: ([x, , pz]) => trodden(kit, x, pz) })); };
  const screws = kit.rivets(Array.from({ length: 9 }, (_, i): V3 => [-1.6 + i * 0.4, 2 * rise + 0.002, middle - 0.034]), { radius: 0.006, style: "round", up: [0, 1, 0], segments: 6 });
  const brass = [angle(rise, front, h - 0.012, 0.03), angle(2 * rise, middle, OPENING.half - 0.002, 0.055), screws];
  // Schwelle: abgelaufenes Holz, vorn die vergoldete Unterleiste mit Rundstab und Hohlkehle
  const inner = OPENING.half + 0.012, tread = moulding(2 * inner, [[2 * rise - 0.05, middle - 0.008], [2 * rise - 0.001, middle - 0.008], [2 * rise - 0.001, 0.02], [2 * rise - 0.001, back], [2 * rise - 0.05, back]], 0.3);
  kit.paint(tread, { tone: -0.3 }); kit.paint(tread, { wear: 0.8, where: ([x, , z]) => trodden(kit, x, z) });
  const band = moulding(2 * inner, [[0.001, 0.066], [0.004, 0.09], [0.012, 0.097], [0.021, 0.094], [0.026, 0.082], [0.034, 0.072], [0.066, 0.07], [0.078, 0.078], [0.083, 0.09], [0.089, 0.092]], 0.3), gold = [kit.place(band, { at: [0, rise, 0] })];
  // Rauten zwischen den Leisten, in der Mitte bleibt Platz für die Tafel
  const lozenge = finish({ points: [-0.034, 0, 0, 0, -0.0165, 0, 0.034, 0, 0, 0, 0.0165, 0, 0, 0, 0.0135], index: [0, 1, 4, 1, 2, 4, 2, 3, 4, 3, 0, 4] }, { crease: 10 });
  gold.push(...mirrored(kit, Array.from({ length: 13 }, (_, i) => kit.place(lozenge, { at: [0.45 + i * 0.1, rise + 0.05, 0.071] }))));
  const plate = kit.place(kit.bevelBox(0.7, 0.084, 0.014, { bevel: 0.004, segments: 1 }), { at: [0, rise + 0.046, 0.0915] }), text = kit.place(facesFront(kit.text7("FLUCHTPUNKT", { height: 0.05, depth: 0.0015, bevel: 0, weight: 0.16, spacing: 0.27 })), { at: [0, rise + 0.021, 0.0985] });
  brass.push(own(kit.paint(plate, { wear: 0.8, dirt: 0.05, tone: 0.25 })), kit.rivets([-0.33, 0.33].map((x): V3 => [x, rise + 0.046, 0.098]), { radius: 0.007, segments: 6 }));
  return { stone, brass, gold, wood: [own(tread)], iron: [text] };
}

/** Kettenglied mit wenig Dreiecken, steht entlang Y. */
function link(kit: Kit, l: number, w: number, wire: number): BufferGeometry {
  const oval = Array.from({ length: 8 }, (_, i): V3 => { const a = ((i + 0.5) / 8) * 2 * Math.PI; return [Math.cos(a) * (w - wire) / 2 * 1.06, Math.sin(a) * (l - w) / 2 * 0.4 + Math.sign(Math.sin(a)) * (l - w) / 2 * 0.62 + Math.sin(a) * (w - wire) / 2, 0]; });
  return kit.tube(oval, wire / 2, { closed: true, radial: 4 });
}

/** Zwei Halter, die über die Oberkante greifen, zwei Ketten von Ösen im Rahmen zu Haken auf der Bilderleiste. */
export function hanging(kit: Kit): BufferGeometry[] {
  const top = FRAME.top, hx = 1.17, cx = 1.52;
  const strap = (points: readonly V3[], wide: number) => kit.tube(points, 0.01, { bend: 0.012, bendSegments: 3, profile: [[-wide / 2, -0.004], [wide / 2, -0.004], [wide / 2, 0.004], [-wide / 2, 0.004]], normal: [0, 0, 1] });
  // Wandplatte mit Spitze oben, davor das Eisen: über den Rahmen, vorn hinunter und zur Schnecke gerollt
  const plate = kit.place(kit.extrude([[-0.038, 0], [0.038, 0], [0.038, 0.17], [0.02, 0.205], [0, 0.232], [-0.02, 0.205], [-0.038, 0.17]], { depth: 0.012, bevel: 0.003, segments: 1, rim: 0 }), { at: [hx, top + 0.012, 0] });
  const arm = strap([[hx, top + 0.12, 0.014], [hx, top + 0.008, 0.016], [hx, top + 0.008, 0.07], [hx, top - 0.03, 0.128], [hx, top - 0.052, 0.182], [hx, top - 0.088, 0.206], [hx, top - 0.12, 0.2], [hx, top - 0.126, 0.212], [hx, top - 0.112, 0.222], [hx, top - 0.1, 0.214]], 0.046);
  const bolts = kit.rivets([[hx, top + 0.15, 0.014], [hx, top + 0.095, 0.022], [hx, top + 0.05, 0.022]] as V3[], { radius: 0.011, segments: 6 });
  // Öse mit Platte im Rücken des Rahmens, Haken über der Leiste, dazwischen die Kette
  const low: V3 = [cx, top + 0.035, 0.052], high: V3 = [cx + 0.05, RAIL.top - 0.045, RAIL.out + 0.018];
  const eye = kit.tube(Array.from({ length: 8 }, (_, i): V3 => [low[0] + Math.cos((i / 8) * 2 * Math.PI) * 0.021, top + 0.018 + Math.sin((i / 8) * 2 * Math.PI) * 0.021, low[2]]), 0.0055, { closed: true, radial: 4 });
  const base = kit.place(kit.bevelBox(0.075, 0.007, 0.045, { bevel: 0.002, segments: 1, rim: 0 }), { at: [cx, top + 0.002, low[2]] });
  const hook = kit.tube([[high[0], RAIL.top - 0.02, 0.012], [high[0], RAIL.top + 0.012, 0.014], [high[0], RAIL.top + 0.014, RAIL.out], [high[0], RAIL.top - 0.02, high[2] + 0.004], [high[0], high[1] - 0.012, high[2]], [high[0], high[1] - 0.008, high[2] + 0.018], [high[0], high[1] + 0.008, high[2] + 0.022]], 0.0065, { bend: 0.01, bendSegments: 2, radial: 5 });
  const one = link(kit, 0.066, 0.04, 0.011), n = 6, dir = high.map((v, i) => v - low[i]) as unknown as V3;
  const chain = Array.from({ length: n }, (_, i) => { const t = (i + 0.5) / n; return kit.place(one, { at: [low[0] + dir[0] * t, low[1] + dir[1] * t, low[2] + dir[2] * t], up: dir, rotate: [0, i % 2 ? 8 : 90, 0] }); });
  return mirrored(kit, [plate, arm, bolts, eye, base, hook, ...chain].map((g) => own(kit.paintWear(g, { amount: 0.85, radius: 0.008, dirt: 0.2 }))));
}
