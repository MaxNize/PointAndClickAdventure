// Arbeitsschürze am Haken: Latz, Tasche mit Lappen, Bänder. Ursprung ist der Haken, der Stoff hängt nach unten, die Wand liegt bei z = 0.
import type { BufferGeometry } from "three";
import { cast } from "../kit/fittings.ts";
import { sheet } from "../kit/ink.ts";
import type { V3 } from "../kit/solid.ts";
import type { Goods } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";

/** Höhe des Hakens über dem Boden */
export const HOOK = 1.66;
const LONG = 0.84, TOP = 0.13, own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };
const smooth = (a: number, b: number, v: number): number => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Halbe Breite in der Tiefe `t` (0 Latz, 1 Saum). Am Haken rafft sich der Latz. */
const half = (t: number): number => 0.05 + 0.03 * smooth(0, 0.16, t) + 0.075 * smooth(0.26, 0.42, t) - 0.012 * smooth(0.6, 1, t);
/** Falten laufen vom Haken herab, unten werden sie breiter */
const fold = (kit: Kit, u: number, t: number): number => (0.006 + 0.017 * smooth(0.1, 0.8, t)) * (0.5 + 0.5 * Math.cos(u * 5.2 + 1.2 * kit.noise(u * 1.5, t * 2, 4) + t * 1.6)) + 0.012 * (1 - u * u);
const lay = (kit: Kit, u: number, t: number, lift = 0): V3 => [u * half(t) + 0.012 * Math.sin(t * 2.4), -TOP - t * LONG - 0.02 * u * u * (1 - smooth(0, 0.2, t)) + 0.012 * u * smooth(0.7, 1, t), 0.006 + fold(kit, u, t) + lift];

/** Stück Stoff auf der Schürze: von u0 bis u1 quer, von t0 bis t1 längs */
function patch(kit: Kit, [u0, u1]: readonly [number, number], [t0, t1]: readonly [number, number], lift: number, columns: number, rows: number): BufferGeometry {
  return own(kit.deform(sheet(1, 1, 0.0022, columns, rows), (p) => { p.set(...lay(kit, u0 + (p.x + 0.5) * (u1 - u0), t1 + (p.y + 0.5) * (t0 - t1), lift + p.z)); }));
}
/** Flecken von Lampenöl und heller Staub am Saum */
const used = (kit: Kit, g: BufferGeometry): BufferGeometry => {
  kit.paint(g, { tone: -0.35 });
  kit.paint(g, { tone: -0.8, dirt: 0.3, where: ([x, y]) => Math.max(0, 1 - Math.hypot((x - 0.05) / 0.05, (y + 0.5) / 0.07), 0.8 - Math.hypot((x + 0.07) / 0.03, (y + 0.72) / 0.05)) * (0.5 + kit.noise(x * 60, y * 60, 8)) });
  return own(kit.paint(g, { dirt: 0.45, tone: 0.3, where: ([x, y]) => smooth(0.8, 1, (-y - TOP) / LONG) * kit.noise(x * 40, y * 40, 9) }));
};

export function apron(kit: Kit): { hook: Goods; cloth: Goods } {
  const hook = [kit.tube([[0, 0.028, 0.002], [0, 0.012, 0.02], [0, -0.006, 0.034], [0, -0.002, 0.052], [0, 0.014, 0.056]], 0.0048, { radial: 7 }), kit.place(kit.lathe([[0, 0], [0.018, 0], [0.018, 0.003], [0.008, 0.006], [0, 0.006]], { segments: 14, bevel: 0 }), { at: [0, 0.026, 0], rotate: [90, 0, 0] })];
  const corner = (s: number): V3 => { const [x, y, z] = lay(kit, s * 0.9, 0.012, 0.003); return [x, y, z]; };
  const [l, r] = [corner(-1), corner(1)], strap = kit.tube([l, [-0.034, -0.05, 0.03], [-0.008, 0.001, 0.039], [0.008, 0.001, 0.039], [0.036, -0.05, 0.03], r], 0.004, { profile: [[-0.0012, -0.007], [0.0012, -0.007], [0.0012, 0.007], [-0.0012, 0.007]] });
  const tie = (s: number, long: number): BufferGeometry => { const [x, y, z] = lay(kit, s * 0.97, 0.42); return kit.tube([[x, y, z], [x + s * 0.012, y - 0.03, z + 0.01], [x + s * 0.004, y - long * 0.6, z + 0.012], [x + s * 0.013, y - long, z + 0.006]], 0.0035, { radial: 5 }); };
  const hem = [patch(kit, [-1, 1], [0.985, 1.0], 0.0022, 30, 1), patch(kit, [-1, 1], [0, 0.022], 0.0022, 16, 1)], pocket = patch(kit, [-0.55, 0.5], [0.5, 0.7], 0.005, 12, 6), rim = patch(kit, [-0.56, 0.51], [0.492, 0.515], 0.0068, 12, 1);
  // Der Lappen quillt aus der Tasche
  const at = lay(kit, 0.05, 0.5), rag = kit.deform(sheet(0.075, 0.1, 0.002, 10, 8), (p) => { const t = 0.5 - p.y / 0.1; p.set(at[0] + p.x * (1 - 0.35 * t) + 0.004 * Math.sin(p.y * 90), at[1] + 0.03 - Math.abs(t - 0.32) * 0.09, at[2] + 0.008 + p.z + (t < 0.32 ? -0.004 : 0.008) + 0.007 * Math.sin(p.x * 120 + t * 3)); });
  const dark = [strap, tie(-1, 0.3), tie(1, 0.22), ...hem, rim].map((g) => own(kit.paint(g, { tone: -0.1, dirt: 0.15 })));
  return { hook: { gusseisen: hook.map((g) => cast(g, { wear: 0.6 })) }, cloth: { stoff: dark, putz: [used(kit, patch(kit, [-1, 1], [0, 1], 0, 26, 26)), used(kit, pocket), own(kit.paint(rag, { tone: -1, dirt: 0.5 }))] } };
}
