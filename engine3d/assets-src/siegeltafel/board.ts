// Der leere Teil der Tafel: dunkles Holz in Messing gefasst, vier Mulden in der Form des Siegels samt Bändern, darin der
// Stern, auf den die Rückseite passt. Darüber die Krone, darunter die Konsole. `glow` ist, was mit allen vieren leuchtet.
import type { BufferGeometry } from "three";
import type { Kit, V2, V3 } from "../kit/index.ts";
import { sealOutline } from "../siegel/seal.ts";
import { cast, facetStar, starOutline } from "../siegelpresse/parts.ts";
import { ARCS, channel, CROWN, HALLS, HOLLOW, hollowX, PANEL, RING, SEAL_R } from "./plan.ts";

const RAD = Math.PI / 180;
const at = (g: BufferGeometry, x: number, y: number, z: number, kit: Kit) => { const painted = g.userData.painted; const out = kit.place(g, { at: [x, y, z] }); if (painted) out.userData.painted = true; return out; };

/** Ringstück um eine Mulde. Profil: erst nach außen, dann nach vorn. */
function arcs(kit: Kit, r: number, profile: V2[], steps: number): BufferGeometry {
  return kit.merge(ARCS.map(([a, b]) => { const n = Math.max(3, Math.round(((b - a) / 298) * steps)); return kit.tube(Array.from({ length: n + 1 }, (_, i): V3 => { const w = (a + ((b - a) * i) / n) * RAD; return [Math.cos(w) * r, Math.sin(w) * r, 0]; }), 0, { profile, normal: [0, 0, 1], crease: 35, bend: 0 }); }));
}

function panel(kit: Kit): BufferGeometry {
  const { w, h, y, back, front, corner } = PANEL, raw = kit.place(kit.extrude(kit.rect(w - 0.01, h - 0.01, corner, 4), { depth: front - back, bevel: 0.004, segments: 1, rim: 0 }), { at: [0, y, back] });
  const pocket = (outline: V2[], x: number, floor: number) => kit.place(kit.extrude(outline, { depth: 0.1, bevel: 0 }), { at: [x, HOLLOW.y, floor] });
  const g = kit.csg.cut(raw, HALLS.flatMap((_, i) => [pocket(sealOutline(SEAL_R, { per: 3, grow: HOLLOW.air }), hollowX(i), HOLLOW.floor), pocket(channel(-1), hollowX(i), 0.056), pocket(channel(1), hollowX(i), 0.056)]), { crease: 25 });
  kit.paint(g, { tone: 0.15 });
  // Grund und Wände der Mulden: seit hundert Jahren leer, dunkel und staubig
  kit.paint(g, { tone: -1.4, dirt: 0.5, where: ([, , z]) => (z > back + 0.01 && z < 0.06 ? 1 : 0) });
  g.userData.painted = true;
  return kit.uv(g, "grain", { along: "x" });
}

function console_(kit: Kit): { wood: BufferGeometry[]; line: BufferGeometry[] } {
  const bar = (w: number, y0: number, y1: number, d: number, bevel: number) => cast(kit, kit.place(kit.bevelBox(w, y1 - y0, d, { bevel, segments: 1, rim: 0 }), { at: [0, (y0 + y1) / 2, d / 2] }), { wear: 0.7 });
  const corbels = [-0.62, 0.62].map((x) => cast(kit, kit.place(kit.extrude([[0, 0], [0.105, 0], [0.1, -0.02], [0.06, -0.034], [0.038, -0.06], [0, -0.075]], { depth: 0.085, bevel: 0.004, segments: 1, rim: 0 }), { rotate: [0, -90, 0], at: [x + 0.0425, 3.297, 0] }), { wear: 0.8 }));
  return { wood: [bar(1.86, 3.272, 3.294, 0.15, 0.006), bar(1.74, 3.235, 3.27, 0.112, 0.012), ...corbels], line: [bar(1.8, 3.261, 3.273, 0.134, 0.003), bar(1.68, 3.223, 3.236, 0.1, 0.003)] };
}

const arcPoint = (half: number, rise: number, t: number): V2 => { const r = (half * half + rise * rise) / (2 * rise), open = Math.asin(half / r); return [r * Math.sin(open * t), rise - r + r * Math.cos(open * t)]; };
const segment = (half: number, rise: number, n: number): V2[] => Array.from({ length: n + 1 }, (_, i) => arcPoint(half, rise, 1 - (2 * i) / n));

/** Bogenkrone: Giebel mit Messingbogen, davor der Stern, von dem Strahlen ausgehen. Eine aufgehende Sonne. */
function crown(kit: Kit) {
  const { half, rise, y } = CROWN, star: V2 = [0, 0.066], n = 16;
  const field = cast(kit, at(kit.extrude(segment(half, rise, n), { depth: 0.062, bevel: 0.004, segments: 1, rim: 0 }), 0, y, 0.012, kit), { wear: 0.5, tone: -0.35 });
  const band = (outer: number, inner: number, depth: number, z: number) => at(kit.extrude([...segment(half + outer, rise + outer, n), ...segment(half - inner, rise - inner, n).reverse()], { depth, bevel: 0.003, segments: 1, rim: 0 }), 0, y, z, kit);
  const rays = [-90, -80, -68, -52, 52, 68, 80, 90].map((a) => {
    const c = Math.cos(a * RAD), s = Math.sin(a * RAD); let far = 0.07;
    while (far < half) { const px = s * far, py = star[1] + c * far, r = (half * half + rise * rise) / (2 * rise); if (Math.hypot(px, py - (rise - r)) > r - 0.029 || far > 0.33) break; far += 0.004; }
    return at(kit.place(kit.extrude([[-0.0025, 0.07], [0.0025, 0.07], [far * 0.024, far], [far * -0.024, far]], { depth: 0.007, bevel: 0 }), { rotate: [0, 0, -a] }), 0, y + star[1], 0.073, kit);
  });
  const big = at(facetStar(0.074, 0.026, 0.006, 0.006), star[0], y + star[1], 0.082, kit);
  kit.paint(big, { wear: 0.8, tone: 0.4 }); big.userData.painted = true;
  const knob = kit.lathe([[0, -0.028], [0.017, -0.028], [0.017, -0.02], [0.012, -0.014], [0.022, 0], [0.0195, 0.013], [0.01, 0.021], [0, 0.023]], { segments: 9, bevel: 0, crease: 40 });
  return {
    field, star: big, brass: [cast(kit, band(0, 0.024, 0.09, 0.008), { wear: 0.9 }), ...rays.map((g) => kit.paint(g, { wear: 0.35 })), ...[-1, 1].map((s) => at(knob, s * (half + 0.026), y + 0.034, 0.06, kit))],
    glow: [at(kit.extrude(starOutline(0.092, 0.47), { depth: 0.004, bevel: 0 }), star[0], y + star[1], 0.0745, kit), at(kit.extrude([...segment(half + 0.02, rise + 0.012, n), ...segment(half - 0.01, rise - 0.01, n).reverse()], { depth: 0.006, bevel: 0 }), 0, y, 0.002, kit)],
  };
}

/** Federring in der Mulde: gewellt und offen, trägt das Siegel und schnappt beim Einrasten. */
export function springRing(kit: Kit): BufferGeometry {
  const r = 0.112, z = 0.0675;
  return kit.paint(kit.tube(Array.from({ length: 20 }, (_, i): V3 => { const a = (100 + (i / 19) * 340) * RAD; return [Math.cos(a) * r, Math.sin(a) * r, z + 0.003 * Math.sin(a * 5)]; }), 0.0042, { bend: 0, radial: 4 }), { wear: 0.5 });
}

export function board(kit: Kit) {
  const { w, h, y, corner, front } = PANEL, top = crown(kit), base = console_(kit);
  const frame = (dw: number, t: number, depth: number, z: number, bevel: number) => at(kit.extrude({ outline: kit.rect(w - dw, h - dw, corner - dw / 2, 4), holes: [kit.rect(w - dw - 2 * t, h - dw - 2 * t, Math.max(0.01, corner - dw / 2 - t), 4)] }, { depth, bevel, segments: 1, rim: 0 }), 0, y, z, kit);
  const each = (g: BufferGeometry, z: number) => HALLS.map((_, i) => at(g, hollowX(i), HOLLOW.y, z, kit));
  const bezel = arcs(kit, RING.bezel, [[-0.013, -0.006], [0.013, -0.006], [0.0115, 0.006], [0.001, 0.0145], [-0.011, 0.007]], 27);
  kit.paint(bezel, { wear: 0.25 });
  kit.paint(bezel, { dirt: 0.6, where: ([, , z]) => (z < 0.005 ? 1 : 0) });
  bezel.userData.painted = true;
  const pin = kit.paint(facetStar(0.058, 0.012, 0.022, 0.004), { wear: 0.2, dirt: 0.25 });
  pin.userData.painted = true;
  const lozenge = kit.lathe([[0, 0.012], [0.022, 0], [0.022, -0.004]], { segments: 4, bevel: 0, crease: 5 });
  const gems = [-1, 0, 1].map((k) => kit.place(lozenge, { rotate: [90, 0, 0], scale: [1, 1.35, 1], at: [k * HOLLOW.step, HOLLOW.y, front] }));
  const nails = kit.rivets([-1, 1].flatMap((sx) => [-1, 1].map((sy): V3 => [sx * (w / 2 - 0.075), y + sy * (h / 2 - 0.075), front])), { radius: 0.012, segments: 8 });
  return {
    wood: [panel(kit), top.field, ...base.wood],
    brass: [cast(kit, frame(0, 0.026, 0.034, 0.066, 0.005), { wear: 0.9 }), ...top.brass, ...base.line, nails],
    gold: each(bezel, front),
    copper: [cast(kit, frame(0.064, 0.008, 0.006, front - 0.001, 0.002), { wear: 0.6 }), top.star, ...each(pin, HOLLOW.floor + 0.021), ...gems],
    glow: [...each(arcs(kit, RING.inlay, [[-0.0052, -0.004], [0.0052, -0.004], [0, 0.0045]], 23), front), frame(-0.044, 0.03, 0.006, 0.002, 0), ...top.glow],
  };
}
