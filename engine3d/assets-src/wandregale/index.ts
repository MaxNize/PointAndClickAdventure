// Zwei kleine Wandregale links und rechts vom Fenster, raumfest: Ursprung = Ecke hinten links. Bretter auf
// Gusswinkeln, darauf Dosen und ein Trichter. Auf dem linken ist gerade jemand am Werk: Lappen, offene Dose, Pinsel.
import type { BufferGeometry } from "three";
import { defineAsset, type Kit, type V2, type V3 } from "../kit/index.ts";
import { cast, studs } from "../kit/fittings.ts";
import { sheet } from "../kit/ink.ts";
import { canister, carton, funnel, jar, put, shelve, stack, tin, type Goods } from "../kit/stores.ts";

/** Oberkante der Bretter. Der linke rechte Winkel braucht 9 cm Luft bis zur Werkzeugwand (Oberkante 1,84 m). */
export const TOP = 1.962, THICK = 0.03;
export const LEFT = { from: 2.6, to: 3.44, depth: 0.25 } as const, RIGHT = { from: 6.13, to: 6.31, depth: 0.2 } as const;

/** Gusswinkel in S-Form unter dem Brett: Arm `out`, Schenkel `down`, mit zwei Schrauben an der Wand. */
function bracket(kit: Kit, x: number, out: number, down: number): Goods {
  const t = 0.012, curve = kit.curve([[0.012, -down + 0.004], [0.016, -down * 0.45], [out * 0.42, -down * 0.3], [out * 0.62, -0.02], [out - 0.004, -0.012]], 3);
  const web = kit.place(kit.extrude([[0, 0], [0, -down], ...curve, [out, 0]] as V2[], { depth: t, bevel: 0.002, segments: 1, rim: 0, center: true }), { rotate: [0, -90, 0] });
  const plate = kit.place(kit.bevelBox(0.032, down + 0.004, 0.006, { bevel: 0.002, rim: 0 }), { at: [0, -down / 2, 0.003] });
  const bolts = studs((down > 0.1 ? [-0.018, -down + 0.014] : [-down + 0.014]).map((y) => [[0, y, 0.006], [0, 0, 1]] as const), 0.006);
  const g = kit.place(kit.merge(cast(web, { wear: 0.9 }), cast(plate, { wear: 0.7 }), cast(bolts, { wear: 0.8 })), { at: [x, TOP - THICK, 0] });
  return { gusseisen: [g] };
}

/** Brett mit runder Vorderkante, dort blank gegriffen. */
function shelf(kit: Kit, { from, to, depth }: { from: number; to: number; depth: number }, tone: number): Goods {
  const g = kit.refine(kit.board(to - from, THICK, depth - 0.004, { bevel: 0.007, tone, rim: 0 }), 0.16);
  g.userData.painted = true;
  kit.paint(g, { wear: 0.9, where: ([x, y, z], n) => (z > depth / 2 - 0.02 && Math.abs(n[1]) > 0.2 && Math.abs(n[2]) > 0.2 ? 0.35 + kit.noise(x * 8, y * 9, 3) * 0.8 : 0) });
  kit.paint(g, { dirt: 0.5, where: ([, , z], n) => (n[1] > 0.8 ? Math.max(0, 0.6 - (z + depth / 2) * 4) : 0) });
  return { "holz-dunkel": [kit.place(g, { at: [(from + to) / 2, TOP - THICK / 2, depth / 2 + 0.002] })] };
}

/** Öllappen über der Vorderkante: liegt auf, knickt über die Rundung und hängt in drei Falten. */
function rag(kit: Kit): BufferGeometry {
  const lie = 0.07, long = 0.21, w = 0.15;
  const g = kit.deform(sheet(w, long, 0.003, 9, 7), (p) => {
    const s = long / 2 - p.y, u = p.x / w, hang = Math.max(0, s - lie), fold = Math.sin(u * 11 + 0.7) * Math.min(1, hang / 0.06), skew = 0.012 * Math.sin(s * 22);
    p.set(p.x * (1 - Math.min(0.3, hang * 2)) + skew, hang > 0 ? -hang + 0.004 : 0.003 + 0.004 * Math.max(0, Math.sin(u * 9 + s * 40)), (hang > 0 ? 0.006 + 0.012 * (1 + fold) * Math.min(1, hang / 0.03) : -(lie - s)) + p.z);
  }, { crease: 70 });
  g.userData.painted = true;
  return kit.paint(kit.paint(g, { tone: 0.55 }), { dirt: 0.7, tone: -0.4, where: ([x, y]) => Math.max(0, 1 - Math.hypot(x + 0.02, y + 0.09) / 0.05) });
}

/** Pinsel, liegt quer über der offenen Dose, die Borsten über dem Rand. */
function brush(kit: Kit): Goods {
  const handle = kit.place(kit.lathe([[0, 0], [0.004, 0.002], [0.0065, 0.05], [0.004, 0.1], [0.006, 0.115], [0, 0.116]], { segments: 7, bevel: 0 }), { rotate: [0, 0, 90] });
  const ferrule = kit.place(kit.bevelBox(0.024, 0.02, 0.012, { bevel: 0.002, rim: 0 }), { at: [0.012, 0, 0] }), hair = kit.place(kit.bevelBox(0.034, 0.022, 0.01, { bevel: 0.003, rim: 0 }), { at: [0.039, 0, 0] });
  hair.userData.painted = true; handle.userData.painted = true;
  return { messing: [cast(ferrule, { wear: 0.6 })], papier: [kit.paint(handle, { tone: -0.35 })], tafel: [kit.paint(hair, { tone: -0.6, dirt: 0.4 })] };
}

function left(kit: Kit): Goods {
  const at = (x: number, z: number, turn = 0): { at: V3; rotate: V3 } => ({ at: [x, TOP, z], rotate: [0, turn, 0] });
  return stack(
    shelf(kit, LEFT, 0.05), bracket(kit, 2.74, 0.21, 0.15), bracket(kit, 3.3, 0.21, 0.082),
    put(kit, tin(kit, { r: 0.058, h: 0.262, label: { y: 0.15, w: 0.13, h: 0.075, rows: 2 } }), at(2.682, 0.13, 14)),
    // Zweite Reihe: steht dahinter und schaut nur oben heraus
    put(kit, tin(kit, { r: 0.045, h: 0.3, tone: -0.3, segments: 10 }), at(2.79, 0.062, 0)),
    put(kit, carton(kit, { w: 0.215, h: 0.142, d: 0.13, tone: 0.1, tag: { y: 0.056, w: 0.11, h: 0.05, rows: 2, tone: 0.1 } }), at(2.895, 0.15, -5)),
    put(kit, tin(kit, { r: 0.042, h: 0.085, lid: "plug", tone: 0.25, label: { y: 0.042, w: 0.1, h: 0.034, rows: 1, tone: -0.1 } }), { at: [2.866, TOP + 0.142, 0.138], rotate: [0, -34, 0] }),
    put(kit, funnel(kit, 0.077, 0.3), at(3.102, 0.118)),
    put(kit, jar(kit, { r: 0.07, h: 0.19, tag: { y: 0.075, w: 0.09, h: 0.055, rows: 2, tone: 0.3 } }), at(3.352, 0.112, 20)),
    // Vorn der Arbeitsplatz: offene Farbdose mit Pinsel, Lappen
    put(kit, tin(kit, { r: 0.036, h: 0.07, lid: "open", segments: 12, label: { y: 0.036, w: 0.075, h: 0.036, rows: 0, tone: -0.5 } }), at(3.225, 0.192, 40)),
    put(kit, brush(kit), { at: [3.226, TOP + 0.0775, 0.192], rotate: [0, 24, -4] }),
    { stoff: [kit.place(rag(kit), { at: [3.03, TOP, LEFT.depth], rotate: [0, 3, 0] })] },
  );
}

function right(kit: Kit): Goods {
  const at = (x: number, z: number, turn = 0): { at: V3; rotate: V3 } => ({ at: [x, TOP, z], rotate: [0, turn, 0] });
  return stack(
    shelf(kit, RIGHT, -0.1), bracket(kit, 6.22, 0.165, 0.14),
    put(kit, tin(kit, { r: 0.036, h: 0.225, label: { y: 0.13, w: 0.085, h: 0.05, rows: 2, tone: 0.1 } }), at(6.176, 0.105, 10)),
    put(kit, jar(kit, { r: 0.03, h: 0.15, segments: 12, tag: { y: 0.05, w: 0.044, h: 0.036, rows: 1 } }), at(6.262, 0.13, -20)),
    put(kit, canister(kit, { w: 0.07, d: 0.05, h: 0.17, tone: -0.35 }), at(6.258, 0.048, 4)),
  );
}

export default defineAsset({
  id: "wandregale",
  budget: { triangles: 6000, size: [3.71, 0.45, 0.28], tolerance: 0.05 },
  build(kit) {
    kit.ambient({ growth: 0, distance: 0.16 });
    return kit.group(...shelve(kit, stack(left(kit), right(kit))));
  },
});
