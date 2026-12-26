// Ein Fenster des Lehrsaals, dreimal gebaut: Laibung, Werksteinbogen, Bank, Sprossen, zwei Klappläden und Fächer im Bogen, dazu ein Gegengewicht am Ständer
// rechts davon, dessen Seil unten über eine Rolle in den Boden läuft. Ursprung: Fenstermitte am Boden, z = 0 ist die Wand, draußen ist −Z.
import { Group, type BufferGeometry } from "three";
import { type AssetDef, defineAsset } from "../kit/index.ts";
import type { V2, V3 } from "../kit/solid.ts";
import { type Goods, shelve, stack } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";
import { arch, WINDOW } from "../lehrsaal-huelle/measures.ts";
import { rim } from "../zimmer-huelle/plaster.ts";
import { shutClip } from "./shut.ts";
import { fan, hub, shutter, type Star } from "./shutter.ts";

const { half: R, sill: SILL, spring: SPRING, depth: DEPTH, sash: PLANE } = WINDOW, HIGH = SPRING + R;
export type Variant = { nr: 1 | 2 | 3; /** Sterne je Laden, Abstand vom Band und Höhe über der Bank */ left: readonly Star[]; right: readonly Star[]; things: (kit: Kit) => Goods };
const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };

function reveal(kit: Kit): BufferGeometry {
  const g = kit.refine(rim(arch(R, SPRING), [0.002, -0.12, PLANE, -DEPTH]), 0.16);
  return own(kit.paint(g, { tone: -0.45, dirt: 0.3, where: ([, y, z]) => Math.min(1, -z * 1.4 + Math.max(0, 0.4 - y)) }));
}
/** Gewände und Bogen aus Werksteinen, jeder anders lang, darin sitzt die Bank */
function ring(kit: Kit, seed: string): BufferGeometry[] {
  const random = kit.rng(`gewaende-${seed}`), out: BufferGeometry[] = [], stone = (outline: V2[], proud: number) => kit.paint(kit.place(kit.extrude(outline, { depth: 0.05 + proud, bevel: 0.009, segments: 1, rim: 0 }), { at: [0, 0, -0.02] }), { tone: -0.35 + random() * 0.55, wear: 0.15 });
  for (const s of [-1, 1]) for (let i = 0, n = 6; i < n; i++) {
    const h = SPRING / n, a = R + 0.002, b = R + (i % 2 ? 0.14 : 0.1) + random() * 0.015, x0 = s < 0 ? -b : a, x1 = s < 0 ? -a : b;
    out.push(stone([[x0, i * h + 0.003], [x1, i * h + 0.003], [x1, (i + 1) * h - 0.003], [x0, (i + 1) * h - 0.003]], random() * 0.014));
  }
  for (let i = 0, n = 11; i < n; i++) {
    const key = i === 5, t0 = (Math.PI * i) / n + 0.004, t1 = (Math.PI * (i + 1)) / n - 0.004, far = R + (key ? 0.2 : 0.13 + random() * 0.02), on = (t: number, r: number): V2 => [Math.cos(t) * r, SPRING + Math.sin(t) * r], ts = [0, 0.5, 1].map((k) => t0 + (t1 - t0) * k);
    out.push(stone([...ts.map((t) => on(t, far)), ...[...ts].reverse().map((t) => on(t, R + 0.002))], key ? 0.035 : random() * 0.014));
  }
  return out;
}
function bench(kit: Kit): BufferGeometry[] {
  const top = kit.refine(kit.bevelBox(2 * R + 0.34, 0.07, 0.36, { bevel: 0.013 }), 0.1), under = kit.bevelBox(2 * R + 0.2, 0.06, 0.12, { bevel: 0.012, segments: 1, rim: 0 });
  kit.paint(top, { tone: -0.1, wear: 0.7, where: ([x, , z]) => Math.max(0, 1 - Math.abs(x) / 0.6) * (z > 0.05 ? 1 : 0.2) });
  return [own(kit.place(top, { at: [0, -0.035, 0.1] })), kit.paint(kit.place(under, { at: [0, -0.095, 0.05] }), { tone: -0.35 })];
}
/** Eichenrahmen mit Mittelpfosten und bleiverglasten Rauten im Bogen. Glas gibt es nur im Bogen, klares wäre ein Schleier vor dem Himmel. */
function sash(kit: Kit): Goods {
  const bar = (w: number, h: number, x: number, y: number, d = 0.05) => kit.place(kit.board(w, h, d, { bevel: 0.006, rim: 0, tone: -0.2 }), { at: [x, y, PLANE] });
  const lead = (a: V2, b: V2) => kit.tube([[...a, PLANE], [...b, PLANE]], 0.0055, { radial: 5 }), inner = R - 0.05, reach = (y: number) => (y <= SPRING ? inner : Math.sqrt(Math.max(0, inner ** 2 - (y - SPRING) ** 2)));
  const frame = kit.place(kit.extrude({ outline: arch(R, SPRING, 0.004), holes: [arch(R - 0.055, SPRING, 0, 0.055).reverse()] }, { depth: 0.07, bevel: 0.006, segments: 1, rim: 0 }), { at: [0, 0, PLANE - 0.035] });
  const rows = Array.from({ length: 8 }, (_, i) => 0.32 * (i + 1)).filter((y) => Math.abs(y - 1.28) > 0.1 && y < SPRING - 0.1), rays = [30, 60, 120, 150].map((deg) => { const a = (deg * Math.PI) / 180; return lead([Math.cos(a) * 0.2, SPRING + Math.sin(a) * 0.2], [Math.cos(a) * inner, SPRING + Math.sin(a) * inner]); });
  const half = kit.tube(Array.from({ length: 13 }, (_, i): V3 => { const a = (Math.PI * i) / 12; return [Math.cos(a) * 0.2, SPRING + Math.sin(a) * 0.2, PLANE]; }), 0.0075, { radial: 5 });
  return {
    "holz-dunkel": [frame, bar(0.055, HIGH - 0.08, 0, HIGH / 2, 0.06), bar(2 * inner, 0.06, 0, SPRING, 0.065), bar(2 * inner, 0.045, 0, 1.28)],
    gusseisen: [half, ...rays, ...rows.map((y) => lead([-reach(y), y], [reach(y), y])), ...[-0.31, 0.31].map((x) => lead([x, 0.05], [x, SPRING - 0.03]))].map((g) => kit.paint(g, { tone: -0.3, dirt: 0.2 })),
  };
}
/** Umlenkrolle oben am Ständer und Seil. Das Gewicht läuft auf dem Seil, wenn die Läden fallen. */
const WEIGHT_X = 0.925;
/** Unten lenkt eine kleinere Rolle das Seil in den Boden, dort läuft es zum Hebel am Lehrerpult (`lehrerpult/lever.ts`). Derselbe helle Hanf wie dort. */
const FOOT = { x: WEIGHT_X + 0.085, y: 0.38, r: 0.04, hole: WEIGHT_X + 0.19 } as const;
export function pulley(kit: Kit): Goods {
  const wheel = (r: number, at: V3) => kit.place(kit.lathe([[0, -0.014], [r, -0.014], [r - 0.015, 0], [r, 0.014], [0, 0.014]], { segments: 18, bevel: 0.002 }), { at, rotate: [90, 0, 0] }), block = (y: number, x = WEIGHT_X) => kit.place(kit.bevelBox(0.05, 0.16, 0.09, { bevel: 0.005, segments: 1, rim: 0 }), { at: [x, y, 0.16] });
  const bow = [180, 200, 220].map((deg): V3 => { const a = (deg * Math.PI) / 180; return [FOOT.x + Math.cos(a) * FOOT.r, FOOT.y + Math.sin(a) * FOOT.r, 0.2]; });
  const rope = [[[WEIGHT_X + 0.045, 4.62, 0.2], ...bow, [FOOT.hole, -0.01, 0.2]], [[WEIGHT_X - 0.045, 4.62, 0.2], [R + 0.03, SILL + SPRING - 0.1, 0.05]]] as V3[][];
  const collar = kit.place(kit.lathe([[0.011, 0], [0.026, 0], [0.024, 0.006], [0.011, 0.006]], { segments: 14, bevel: 0 }), { at: [FOOT.hole, 0, 0.2] });
  return { gusseisen: [wheel(0.055, [WEIGHT_X, 4.62, 0.2]), block(4.68), wheel(FOOT.r + 0.012, [FOOT.x, FOOT.y, 0.2]), block(FOOT.y + 0.02, FOOT.x)], messing: [collar], papier: rope.map((p) => own(kit.paint(kit.tube(p, 0.009, { radial: 6, bend: 0 }), { tone: -0.05, dirt: 0.35 }))) };
}
const weight = (kit: Kit): Goods => ({ gusseisen: [kit.paint(kit.lathe([[0, 0], [0.045, 0], [0.052, 0.02], [0.052, 0.2], [0.034, 0.235], [0.012, 0.25], [0.012, 0.275], [0, 0.275]], { segments: 16 }), { tone: -0.1, wear: 0.35 })] });

export function hallWindow(id: string, { nr, left, right, things }: Variant): AssetDef {
  return defineAsset({
    id,
    budget: { triangles: 27000, size: [1.72, 4.77, 1.0], tolerance: 0.35 },
    build(kit: Kit) {
      kit.ambient({ distance: 0.3, growth: 0.06, detail: 0.1, ground: false, wall: false });
      const up = (g: BufferGeometry) => { const o = kit.place(g, { at: [0, SILL, 0] }); if (g.userData.painted) own(o); return o; };
      const lift = (goods: Goods): Goods => Object.fromEntries(Object.entries(goods).map(([name, list]) => [name, list.map(up)]));
      return kit.group(
        kit.mesh(up(reveal(kit)), "stein"),
        kit.pivot(`gewaende-${nr}`, [0, 0, 0], kit.mesh(kit.merge(ring(kit, id).map(up)), "stein")),
        kit.pivot(`bank-${nr}`, [0, 0, 0], kit.mesh(kit.merge(bench(kit).map(up)), "stein"), ...shelve(kit, lift(things(kit)))),
        ...shelve(kit, stack(lift(sash(kit)), pulley(kit))),
        Object.assign(new Group(), { name: "verdunkelung" }).translateY(SILL).add(shutter(kit, -1, left, `${nr}l`), shutter(kit, 1, right, `${nr}r`), ...fan(kit, -1, left, `${nr}l`), ...fan(kit, 1, right, `${nr}r`), ...shelve(kit, hub(kit))),
        kit.pivot(`gewicht-${nr}`, [WEIGHT_X + 0.045, 3.4, 0.2], ...shelve(kit, weight(kit))),
        ...(nr === 2 ? [kit.hotspot("hotspot-fenster", kit.place(kit.bevelBox(2 * R, HIGH, 0.12, { bevel: 0 }), { at: [0, SILL + HIGH / 2, 0.02] }))] : []),
      );
    },
    clips: () => [shutClip()],
  });
}
