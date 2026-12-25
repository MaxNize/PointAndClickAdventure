// Vitas Koffer: der einzige, den sie besitzt, und sie ist eben erst angekommen. Leder über Holz, abgestoßen, an einer Stelle
// von Hand geflickt, die Riemen noch zu. Ursprung: Mitte der Standfläche, die große Seite zeigt nach +Z.
import type { BufferGeometry } from "three";
import { defineAsset } from "../kit/index.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";

const W = 0.72, H = 0.42, D = 0.23, FOOT = 0.012, MID = FOOT + H / 2, FACE = D / 2;
const own = (g: BufferGeometry) => { g.userData.painted = true; return g; };
const near = (d: number, r: number) => Math.max(0, 1 - Math.abs(d) / r);

/** Zwei Schalen mit weich gewölbten Seiten, dazwischen die Fuge. Beulen, wo er schon umgefallen ist. */
function shells(kit: Kit): BufferGeometry[] {
  return [1, -1].map((s) => {
    const deep = s > 0 ? D * 0.34 : D * 0.66 - 0.004, g = kit.refine(kit.bevelBox(W, H, deep, { bevel: 0.022, segments: 5 }), 0.026), z = s > 0 ? FACE - deep / 2 : -FACE + deep / 2;
    kit.deform(g, (p) => {
      const side = Math.max(0, 1 - (p.x / (W / 2)) ** 4) * Math.max(0, 1 - (p.y / (H / 2)) ** 4);
      if (p.z * s > 0) p.z += s * (0.009 * side + 0.005 * side * (kit.noise(p.x * 7, p.y * 7, s + 3) - 0.5) - 0.011 * Math.exp(-(((p.x - 0.19) / 0.07) ** 2) - ((p.y + 0.09) / 0.05) ** 2));
      p.y += 0.004 * (kit.noise(p.x * 5, p.z * 5, 9) - 0.5);
    });
    kit.paintWear(kit.paint(g, { tone: 0.12 }), { amount: 0.9, dirt: 0.5, radius: 0.03 });
    kit.paint(g, { wear: 0.5, where: ([x, y]) => Math.max(0, kit.noise(x * 26, y * 5, 7) - 0.62) * 2.4 });
    kit.paint(g, { tone: -0.5, dirt: 0.5, where: ([x, y]) => near(y + H / 2, 0.11) * (0.4 + 0.8 * kit.noise(x * 9, y * 12, 2)) });
    return own(kit.place(g, { at: [0, MID, z] }));
  });
}

/** Lederecken, Naht um die Schalen und Flicken: dunkler als der Koffer */
function trims(kit: Kit): BufferGeometry[] {
  const out: BufferGeometry[] = [], r = 0.075;
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
    const deep = sz > 0 ? D * 0.34 : D * 0.3, over = 0.003;
    out.push(kit.place(kit.refine(kit.bevelBox(r, r, deep, { bevel: 0.021, segments: 5 }), 0.03), { at: [sx * (W / 2 + over - r / 2), MID + sy * (H / 2 + over - r / 2), sz * (FACE + over - deep / 2)] }));
  }
  for (const y of [-1, 1]) out.push(kit.place(kit.bevelBox(W - 0.03, 0.006, 0.014, { bevel: 0.002, segments: 1, rim: 0 }), { at: [0, MID + y * (H / 2 + 0.001), FACE - D * 0.34] }));
  const patch = kit.deform(kit.refine(kit.extrude(kit.roundCorners([[-0.055, -0.04], [0.05, -0.046], [0.058, 0.036], [-0.05, 0.044]], 0.01), { depth: 0.003, bevel: 0.001, segments: 1, rim: 0 }), 0.02), (p) => { p.z += 0.002 * kit.noise(p.x * 40, p.y * 40, 5); });
  out.push(kit.paint(kit.place(patch, { at: PATCH, rotate: [0, 0, 7] }), { tone: 0.5 }));
  return out;
}
const PATCH: V3 = [-0.075, MID - 0.045, FACE + 0.0115];
/** Zwei Riemen rundum, Griff und Gürtelschlaufen */
const STRAPS = [-0.2, 0.2] as const;
function straps(kit: Kit): BufferGeometry[] {
  const y = H / 2 + 0.004, z = FACE + 0.012, profile: V2[] = [[-0.019, -0.0025], [0.019, -0.0025], [0.019, 0.0025], [-0.019, 0.0025]];
  const around = STRAPS.map((x) => kit.tube(kit.roundCorners([[-z, -y], [z, -y], [z, y], [-z, y]], 0.022).map(([a, b]): V3 => [x, MID + b, a]), 0.004, { closed: true, profile, normal: [0, -1, 0] }));
  const ends = STRAPS.map((x) => kit.place(kit.deform(kit.refine(kit.bevelBox(0.034, 0.085, 0.0035, { bevel: 0.001, segments: 1, rim: 0 }), 0.02), (p) => { p.z += 0.012 * Math.max(0, -p.y / 0.0425) ** 2; }), { at: [x, MID - 0.045, z + 0.005], rotate: [0, 0, x * 14] }));
  const grip = kit.tube([[-0.075, 0, 0], [-0.066, 0.03, 0], [-0.03, 0.041, 0], [0.03, 0.041, 0], [0.066, 0.03, 0], [0.075, 0, 0]], 0.0085, { bend: 0.02, radial: 12 });
  return [...around, ...ends, kit.place(grip, { at: [0, FOOT + H + 0.004, 0.02] })];
}

/** Schnallen, Nägel an den Ecken, Griffhalter, Schloss */
function brass(kit: Kit): BufferGeometry[] {
  const z = FACE + 0.017, frame = (x: number) => [kit.tube(kit.roundCorners([[-0.026, -0.017], [0.026, -0.017], [0.026, 0.017], [-0.026, 0.017]], 0.006).map(([a, b]): V3 => [x + a, MID + 0.012 + b, z + 0.002]), 0.0028, { closed: true, radial: 7 }), kit.tube([[x, MID + 0.028, z + 0.003], [x, MID - 0.008, z + 0.006]], 0.002, { radial: 6 })];
  const nails: V3[] = [-1, 1].flatMap((sx) => [-1, 1].flatMap((sy) => ([[0.052, 0.018], [0.018, 0.052], [0.037, 0.037]] as V2[]).map(([a, b]): V3 => [sx * (W / 2 - a), MID + sy * (H / 2 - b), FACE + 0.006])));
  const lock = kit.place(kit.extrude(kit.roundCorners([[-0.022, -0.026], [0.022, -0.026], [0.022, 0.022], [0, 0.034], [-0.022, 0.022]], 0.006), { depth: 0.004, bevel: 0.0012, segments: 1, rim: 0 }), { at: [0, MID + 0.13, FACE + 0.0075] });
  const lugs = [-0.075, 0.075].map((x) => kit.place(kit.lathe([[0, 0], [0.014, 0], [0.014, 0.004], [0.008, 0.01], [0, 0.01]], { segments: 14 }), { at: [x, FOOT + H + 0.001, 0.02] }));
  const feet = [-1, 1].flatMap((sx) => [-1, 1].map((sz) => kit.place(kit.lathe([[0, 0], [0.012, 0], [0.015, 0.006], [0.015, 0.014], [0, 0.014]], { segments: 12 }), { at: [sx * (W / 2 - 0.05), 0, sz * (FACE - 0.04)] })));
  return [...STRAPS.flatMap(frame), kit.rivets(nails, { radius: 0.0048, segments: 9 }), lock, ...lugs, ...feet];
}

/** Anhänger der Reise am Griff, grobe Stiche um den Flicken */
function paper(kit: Kit): { tag: BufferGeometry[]; ink: BufferGeometry[] } {
  const at: V3 = [0.115, FOOT + H - 0.02, FACE + 0.017], rotate: V3 = [-6, 4, 9], set = (g: BufferGeometry) => kit.place(g, { at, rotate });
  const tag = set(kit.paint(kit.extrude([[-0.02, -0.075], [0.02, -0.075], [0.02, -0.012], [0.01, 0], [-0.01, 0], [-0.02, -0.012]], { depth: 0.0012, bevel: 0, rim: 0 }), { tone: 0.45 }));
  const string = kit.tube([[0.115, at[1] - 0.006, at[2] + 0.002], [0.1, at[1] + 0.03, at[2] - 0.02], [0.072, FOOT + H + 0.022, 0.03]], 0.0013, { radial: 5 });
  const [x, y, z] = PATCH, stitches = Array.from({ length: 22 }, (_, i) => {
    const t = i / 22, side = Math.floor(t * 4), u = t * 4 - side - 0.5, [a, b] = ([[u * 0.1, -0.038], [0.047, u * 0.075], [-u * 0.1, 0.035], [-0.046, -u * 0.075]] as V2[])[side]!;
    return kit.place(kit.bevelBox(0.0024, 0.0105, 0.0016, { bevel: 0, rim: 0 }), { at: [x + a, y + b, z + 0.0055], rotate: [0, 0, side % 2 ? 78 + (i % 3) * 9 : (i % 3) * 9 - 8] });
  });
  const ink = [0, 1, 2].map((i) => set(kit.place(kit.bevelBox(i === 1 ? 0.018 : 0.027, 0.0022, 0.0006, { bevel: 0, rim: 0 }), { at: [i === 1 ? -0.0045 : 0, -0.03 - i * 0.012, 0.0018] })));
  return { tag: [tag, string, ...stitches.map((g) => kit.paint(g, { tone: 0.6 }))], ink };
}

export default defineAsset({
  id: "koffer",
  budget: { triangles: 72000, size: [0.72, 0.49, 0.27], tolerance: 0.05 },
  build(kit) {
    kit.ambient({ distance: 0.15, growth: 0.05, detail: 0.1, ground: true, wall: false });
    const at: V3 = [0, 0, 0], small = { castShadow: false }, { tag, ink } = paper(kit), dark = [...trims(kit), ...straps(kit)].map((g) => kit.paintWear(kit.paint(g, { tone: -0.15 }), { amount: 0.85, dirt: 0.4, radius: 0.01 }));
    return kit.group(
      kit.mesh(own(kit.merge(shells(kit))), "leder"),
      kit.pivot("beschlag", at, kit.mesh(own(kit.merge(dark)), "leder"), kit.mesh(kit.merge(brass(kit)), "messing"), kit.mesh(own(kit.merge(tag)), "papier", small), kit.mesh(kit.merge(ink), "tafel", small)),
    );
  },
});
