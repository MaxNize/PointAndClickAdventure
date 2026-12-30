// Ein Fenster des Krankenflügels, dreimal gebaut: gekalkte Laibung, Bogen aus hellem Werkstein, tiefe Bank, schmale Eisensprossen.
// Ursprung: Fenstermitte am Boden, z = 0 ist die Wand, draußen ist −Z.
import type { BufferGeometry } from "three";
import { type AssetDef, defineAsset } from "../kit/index.ts";
import type { V2, V3 } from "../kit/solid.ts";
import { type Goods, shelve } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";
import { arch, WINDOW } from "../krankenfluegel-huelle/measures.ts";
import { rim } from "../zimmer-huelle/plaster.ts";

const { half: R, sill: SILL, spring: SPRING, depth: DEPTH, sash: PLANE } = WINDOW, HIGH = SPRING + R;
const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };

/** Laibung im Ton der Wand, nach draußen heller vom Licht gebleicht */
const reveal = (kit: Kit): BufferGeometry => own(kit.paint(kit.refine(rim(arch(R, SPRING), [0.002, -0.12, PLANE, -DEPTH]), 0.14), { tone: 0.9, dirt: 0.15, where: ([, y]) => 0.7 + Math.max(0, 0.3 - y) }));

/** Gewände und Bogen aus Werksteinen, jeder anders lang, mit der Wand überkalkt */
function ring(kit: Kit, seed: string): BufferGeometry[] {
  const random = kit.rng(`gewaende-${seed}`), out: BufferGeometry[] = [], n = 6;
  const stone = (outline: V2[], proud: number) => kit.paint(kit.place(kit.extrude(outline, { depth: 0.045 + proud, bevel: 0.009, segments: 1, rim: 0 }), { at: [0, 0, -0.02] }), { tone: random() * 0.5, dirt: 0.82 + random() * 0.18, wear: 0.2 });
  for (const s of [-1, 1]) for (let i = 0; i < n; i++) {
    const h = SPRING / n, a = R + 0.002, b = R + (i % 2 ? 0.13 : 0.09) + random() * 0.012, x0 = s < 0 ? -b : a, x1 = s < 0 ? -a : b;
    out.push(stone([[x0, i * h + 0.003], [x1, i * h + 0.003], [x1, (i + 1) * h - 0.003], [x0, (i + 1) * h - 0.003]], random() * 0.012));
  }
  for (let i = 0, count = 11; i < count; i++) {
    const key = i === 5, t0 = (Math.PI * i) / count + 0.004, t1 = (Math.PI * (i + 1)) / count - 0.004, far = R + (key ? 0.19 : 0.12 + random() * 0.015), on = (t: number, r: number): V2 => [Math.cos(t) * r, SPRING + Math.sin(t) * r], ts = [0, 0.5, 1].map((k) => t0 + (t1 - t0) * k);
    out.push(stone([...ts.map((t) => on(t, far)), ...[...ts].reverse().map((t) => on(t, R + 0.002))], key ? 0.03 : random() * 0.012));
  }
  return out;
}
function bench(kit: Kit): BufferGeometry[] {
  const top = kit.refine(kit.bevelBox(2 * R + 0.32, 0.06, 0.34, { bevel: 0.013 }), 0.1);
  kit.paint(top, { tone: 0.3, dirt: 0.55 });
  kit.paint(top, { wear: 0.8, where: ([x, , z]) => Math.max(0, 1 - Math.abs(x) / 0.6) * (z > 0.05 ? 1 : 0.2) });
  return [own(kit.place(top, { at: [0, -0.03, 0.07] })), kit.paint(kit.place(kit.bevelBox(2 * R + 0.18, 0.05, 0.1, { bevel: 0.012, segments: 1, rim: 0 }), { at: [0, -0.083, 0.03] }), { tone: 0, dirt: 0.4 })];
}
/** Schmale Eisensprossen, zwei Flügel und ein Fächer im Bogen. Kein Glas: Klares wäre ein Schleier vor dem Himmel. */
function sash(kit: Kit): Goods {
  const inner = R - 0.045, reach = (y: number) => (y <= SPRING ? inner : Math.sqrt(Math.max(0, inner ** 2 - (y - SPRING) ** 2)));
  const bar = (w: number, h: number, x: number, y: number, d = 0.04) => kit.paint(kit.place(kit.bevelBox(w, h, d, { bevel: 0.005, segments: 1, rim: 0 }), { at: [x, y, PLANE] }), { tone: -0.2, wear: 0.25 });
  const thin = (a: V2, b: V2) => kit.paint(kit.tube([[...a, PLANE], [...b, PLANE]], 0.0085, { radial: 5 }), { tone: -0.3 });
  const frame = kit.paint(kit.place(kit.extrude({ outline: arch(R, SPRING, 0.004), holes: [arch(R - 0.045, SPRING, 0, 0.045).reverse()] }, { depth: 0.06, bevel: 0.006, segments: 1, rim: 0 }), { at: [0, 0, PLANE - 0.03] }), { tone: -0.2 });
  const rays = [36, 72, 108, 144].map((deg) => { const a = (deg * Math.PI) / 180; return thin([Math.cos(a) * 0.2, SPRING + Math.sin(a) * 0.2], [Math.cos(a) * inner, SPRING + Math.sin(a) * inner]); });
  const bow = kit.tube(Array.from({ length: 13 }, (_, i): V3 => { const a = (Math.PI * i) / 12; return [Math.cos(a) * 0.2, SPRING + Math.sin(a) * 0.2, PLANE]; }), 0.0085, { radial: 5 });
  return { gusseisen: [frame, bow, ...rays, bar(0.05, SPRING, 0, SPRING / 2), bar(2 * inner, 0.05, 0, SPRING), ...[0.44, 0.88, 1.32, 1.76].map((y) => thin([-reach(y), y], [reach(y), y])), ...[-0.3, 0.3].map((x) => thin([x, 0.04], [x, SPRING - 0.02])), bar(0.02, 0.16, 0.045, 1.0, 0.07)] };
}

export function wardWindow(nr: 1 | 2 | 3): AssetDef {
  const id = `krankenfluegel-fenster-${nr}`;
  return defineAsset({
    id,
    budget: { triangles: 14000, size: [1.56, 3.0, 0.75], tolerance: 0.35 },
    build(kit: Kit) {
      kit.ambient({ distance: 0.3, growth: 0.06, detail: 0.1, ground: false, wall: false });
      const up = (g: BufferGeometry) => { const o = kit.place(g, { at: [0, SILL, 0] }); return g.userData.painted ? own(o) : o; };
      return kit.group(
        kit.mesh(up(reveal(kit)), "putz"),
        kit.pivot(`gewaende-${nr}`, [0, 0, 0], kit.mesh(kit.merge(ring(kit, id).map(up)), "stein")),
        kit.pivot(`bank-${nr}`, [0, 0, 0], kit.mesh(kit.merge(bench(kit).map(up)), "stein")),
        ...shelve(kit, Object.fromEntries(Object.entries(sash(kit)).map(([name, list]) => [name, list.map(up)]))),
        ...(nr === 2 ? [kit.hotspot("hotspot-fenster", kit.place(kit.bevelBox(2 * R, HIGH, 0.12, { bevel: 0 }), { at: [0, SILL + HIGH / 2, 0.02] }))] : []),
      );
    },
  });
}
