// Der Kuchen zum Jahresende: zwei Stockwerke mit weißem Guss, vorn fehlt schon ein Stück, obenauf Kerzen. Daneben Teller und ein Napfkuchen.
import type { BufferGeometry, Object3D } from "three";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";

const own = (g: BufferGeometry): BufferGeometry => Object.assign(g, { userData: { ...g.userData, painted: true } });
/** Kalk auf `stein` wird fast weiß, wie Porzellan oder Zuckerguss */
const SUGAR = { tone: 0.95, dirt: 0.6 };
/** Stockwerk mit fehlendem Stück von `from` bis `to` (Grad, 90 zeigt nach vorn) */
function tier(kit: Kit, r: number, h: number, y: number, [from, to]: V2): { icing: BufferGeometry; crumb: BufferGeometry[] } {
  const steps = 40, rad = Math.PI / 180, arc = (q: number): V2[] => Array.from({ length: steps + 1 }, (_, i): V2 => { const a = (to + ((360 - to + from) * i) / steps) * rad; return [Math.cos(a) * q, -Math.sin(a) * q]; });
  const slab = (q: number, high: number, low: number) => kit.place(kit.extrude([...arc(q), [0, 0]].reverse() as V2[], { depth: high, bevel: 0.006, segments: 2, rim: 0 }), { at: [0, low, 0], rotate: [-90, 0, 0] });
  const icing = kit.deform(kit.refine(slab(r, 0.022, y + h - 0.02), 0.05), (p) => { const q = Math.hypot(p.x, p.z); if (q > r * 0.93 && p.y < y + h - 0.012) p.y -= 0.035 * Math.max(0, Math.sin(Math.atan2(p.z, p.x) * 11) * 0.6 + 0.3); });
  return { icing: kit.paint(icing, SUGAR), crumb: [kit.paint(slab(r - 0.008, h * 0.46, y), { tone: -0.35 }), kit.paint(slab(r - 0.014, 0.012, y + h * 0.46), { tone: 0.5 }), kit.paint(slab(r - 0.008, h * 0.42, y + h * 0.54), { tone: -0.3 })] };
}
export function cake(kit: Kit, at: V3): Object3D[] {
  const set = (list: BufferGeometry[]) => own(kit.place(kit.merge(list), { at })), low = tier(kit, 0.21, 0.13, 0.055, [62, 96]), high = tier(kit, 0.135, 0.11, 0.186, [420, 421]);
  const stand = kit.lathe([[0, 0], [0.1, 0], [0.105, 0.008], [0.035, 0.02], [0.03, 0.036], [0.24, 0.044], [0.25, 0.054], [0, 0.05]], { segments: 32, bevel: 0 });
  const plates = [0, 1, 2, 3].map((i) => kit.place(kit.lathe([[0, 0.003], [0.055, 0.002], [0.088, 0.014], [0.09, 0.017], [0.056, 0.007], [0, 0.007]], { segments: 20, bevel: 0 }), { at: [0.5 + (i % 2) * 0.006, i * 0.009, 0.05] }));
  const cherries: V3[] = Array.from({ length: 9 }, (_, i) => { const a = ((104 + i * 36) * Math.PI) / 180; return [Math.cos(a) * 0.175, 0.186, Math.sin(a) * 0.175]; });
  const candles: V3[] = Array.from({ length: 7 }, (_, i) => { const a = (i / 7) * Math.PI * 2 + 0.3; return [Math.cos(a) * 0.092, 0.298, Math.sin(a) * 0.092]; });
  // Napfkuchen links mit Zucker, rechts ein Stück auf einem Teller
  const ring = kit.deform(kit.lathe([[0.03, 0], [0.12, 0], [0.128, 0.03], [0.105, 0.085], [0.075, 0.1], [0.045, 0.085], [0.03, 0.05]], { segments: 48, bevel: 0 }), (p) => { const k = 1 + 0.05 * Math.sin(Math.atan2(p.z, p.x) * 12) * (p.y / 0.1); p.x *= k; p.z *= k; });
  const bun = kit.place(kit.paint(kit.paint(ring, { tone: -0.3 }), { tone: 1, where: ([, y]) => Math.max(0, (y - 0.07) / 0.02) }), { at: [-0.52, 0.02, 0.02] }), board = kit.place(kit.lathe([[0, 0], [0.16, 0], [0.165, 0.012], [0.158, 0.02], [0, 0.02]], { segments: 28, bevel: 0 }), { at: [-0.52, 0, 0.02] });
  const flame = kit.lathe([[0, 0], [0.007, 0.009], [0.005, 0.022], [0, 0.036]], { segments: 7, bevel: 0 }), glow = kit.mesh(kit.place(kit.merge(candles.map(([x, y, z]) => kit.place(flame, { at: [x, y + 0.066, z] }))), { at }), "leuchten-mond", { castShadow: false });
  glow.userData.glow = 1;
  return [
    kit.mesh(set([...low.crumb, ...high.crumb, bun, ...candles.map((p) => kit.place(kit.paint(kit.lathe([[0.0055, 0], [0.0055, 0.06], [0, 0.062]], { segments: 7, bevel: 0 }), { tone: 0.7 }), { at: p }))]), "papier"),
    kit.mesh(set([low.icing, high.icing]), "stein"), kit.mesh(set([stand, ...plates]), "eisen-matt"), kit.mesh(set([board]), "holz"), kit.mesh(set(cherries.map((p) => kit.place(kit.lathe([[0, 0], [0.012, 0.004], [0.014, 0.012], [0.008, 0.022], [0, 0.024]], { segments: 9, bevel: 0 }), { at: p }))), "lack-rot", { castShadow: false }), glow,
  ];
}
