// Nachttisch zwischen den Betten, das einzige Möbel, das sich beide teilen. Links, bei Vita, ist noch Platz. Rechts steht Reginas
// Tasse. Die Schublade gehört Vita: Abends legt sie die Box ihrer Mutter hinein (ablegen.ts). Ursprung: Mitte der Standfläche, die Wand liegt bei −Z.
import type { BufferGeometry } from "three";
import { lyingBook, placeBook } from "../buecherstapel/book.ts";
import { defineAsset } from "../kit/index.ts";
import { panel, spindle, walnut } from "../kit/joinery.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { drawerClip } from "./ablegen.ts";

const W = 0.32, D = 0.33, TOP = 0.52, LEG = 0.034;
/** Maße der geschlossenen Schublade: Breite und Höhe der Front, deren Mitte (y, z), Hinterkante und Oberseite des Bodens */
export const DRAWER = { w: W - 2 * LEG - 0.005, h: 0.166, y: 0.4075, front: D / 2 - 0.004, back: -0.14, floor: 0.3392 } as const;
const near = (d: number, r: number) => Math.max(0, 1 - Math.abs(d) / r);

/** Platte mit runder Nase. Ringe vom Fuß früherer Lampen haben sich eingebrannt, keiner sitzt genau über dem anderen. */
function plate(kit: Kit): BufferGeometry {
  const g = kit.refine(kit.board(0.36, 0.024, 0.37, { bevel: 0.008, segments: 3 }), 0.012), marks = [[0.01, 0.022, 0.07], [-0.05, 0.055, 0.058], [0.045, -0.02, 0.064]] as const;
  kit.paint(g, { tone: 0.15 });
  kit.paint(g, { wear: 0.75, where: ([x, y, z]) => (y > 0 ? near(z - 0.17, 0.035) * (0.5 + 0.5 * kit.noise(x * 22, 2, z * 9)) : 0) });
  kit.paint(g, { tone: -0.95, dirt: 0.9, where: ([x, y, z]) => (y > 0.008 ? Math.max(...marks.map(([a, b, r], i) => near(Math.hypot(x - a, z - b) - r - 0.012, 0.014) * (i ? 0.75 : 1))) : 0) });
  return kit.place(g, { at: [0, TOP - 0.012, 0.005] });
}

/** Gestell: vier Pfosten auf gedrechselten Füßen, Wangen, Böden und eine geschweifte Schürze */
function carcass(kit: Kit): BufferGeometry[] {
  const out: BufferGeometry[] = [], put = (g: BufferGeometry, at: V3, rotate?: V3) => out.push(kit.place(g, { at, ...(rotate && { rotate }) }));
  const foot: V2[] = [[0, 0], [0.011, 0], [0.018, 0.018], [0.012, 0.036], [0.017, 0.05], [0, 0.05]], x = W / 2 - LEG / 2, z = D / 2 - LEG / 2;
  for (const [a, b] of [[-x, z], [x, z], [-x, -z], [x, -z]] as const) { put(spindle(kit, foot), [a, 0, b]); put(kit.board(LEG, 0.45, LEG, { bevel: 0.004 }), [a, 0.271, b]); }
  for (const s of [-1, 1]) {
    const { frame, field } = panel(kit, D - 2 * LEG + 0.002, 0.36, { deep: 0.008, grain: "y", seed: `wange${s}` });
    for (const g of [frame, field]) put(g, [s * (W / 2 - 0.006), 0.31, 0], [0, s * 90, 0]);
    put(kit.board(0.01, 0.4, D - 2 * LEG, { bevel: 0, rim: 0 }), [s * (W / 2 - 0.026), 0.29, 0]);
    put(kit.board(0.016, 0.05, D - 2 * LEG, { bevel: 0.003, rim: 0 }), [s * (W / 2 - 0.012), 0.108, 0]);
  }
  put(kit.board(W - LEG, 0.4, 0.012, { bevel: 0, rim: 0 }), [0, 0.29, -D / 2 + 0.01]);
  put(kit.refine(kit.board(W - 0.02, 0.014, D - 0.02, { bevel: 0.003 }), 0.05), [0, 0.123, 0]);
  put(kit.board(W - 0.02, 0.014, D - 0.02, { bevel: 0.003 }), [0, 0.3155, 0]);
  const wide = W / 2 - LEG, apron: V2[] = [[-wide, 0], [-wide, -0.045], [-0.07, -0.022], [-0.03, -0.034], [0, -0.038], [0.03, -0.034], [0.07, -0.022], [wide, -0.045], [wide, 0]];
  put(kit.uv(kit.extrude(apron, { depth: 0.014, bevel: 0.002, segments: 1, rim: 0 }), "grain", { along: "x" }), [0, 0.118, D / 2 - 0.02]);
  return out;
}

/** Schublade, innen Platz für die Box der Mutter (22 × 14 × 17 cm, quer): Front, Seiten, Rückwand und ein Boden aus hellerem Holz */
function drawer(kit: Kit): { wood: BufferGeometry[]; inside: BufferGeometry[]; brass: BufferGeometry[]; slit: BufferGeometry } {
  const { w, h, y, front: z, back, floor } = DRAWER, { frame, field } = panel(kit, w - 0.036, h - 0.036, { deep: 0.006, grain: "x", step: 0.05, seed: "schublade" }), deep = z - 0.008 - back, mid = (z - 0.008 + back) / 2;
  const front = kit.refine(kit.board(w, h, 0.016, { bevel: 0.003 }), 0.04), wood = [kit.place(front, { at: [0, y, z] }), ...[frame, field].map((g) => kit.place(g, { at: [0, y, z + 0.0125] }))];
  const low = floor - 0.008, side = h - 0.022, plank = (sx: number, sy: number, sz: number, at: V3) => kit.place(kit.refine(kit.board(sx, sy, sz, { bevel: 0.0015, rim: 0 }), 0.03), { at });
  const inside = [...[-1, 1].map((s) => plank(0.009, side, deep, [s * (w / 2 - 0.0055), low + side / 2, mid])), plank(w - 0.02, side - 0.008, 0.009, [0, low + side / 2, back + 0.0045]), plank(w - 0.018, 0.007, deep - 0.002, [0, floor - 0.0036, mid])];
  const plateShape: V2[] = [[-0.026, 0], [-0.017, -0.013], [0, -0.017], [0.017, -0.013], [0.026, 0], [0.017, 0.013], [0, 0.017], [-0.017, 0.013]];
  const ring = kit.circle(0.015, 18).map(([a, b]): V3 => [a, y - 0.016 + b, z + 0.0265 - b * 0.18]);
  const brass = [kit.place(kit.extrude(plateShape, { depth: 0.003, bevel: 0.001, segments: 1, rim: 0 }), { at: [0, y, z + 0.0125] }), kit.place(kit.lathe([[0, 0], [0.006, 0], [0.004, 0.006], [0.0065, 0.011], [0, 0.014]], { segments: 12 }), { at: [0, y, z + 0.015], rotate: [90, 0, 0] }), kit.tube(ring, 0.0021, { closed: true, radial: 7 })];
  // Hinter der Oberkante der Front: Dort dringt am Ende des Prologs das Licht der Box heraus (`pivot:spaltlicht`, hier aus).
  return { wood, inside, brass, slit: kit.place(kit.bevelBox(w - 0.024, 0.005, 0.001, { bevel: 0, rim: 0 }), { at: [0, y + h / 2 + 0.0005, z - 0.009] }) };
}

/** Tasse mit Henkel und Löffel, zwei abgebrannte Hölzchen daneben */
function cup(kit: Kit): { clay: BufferGeometry; spoon: BufferGeometry; matches: BufferGeometry[] } {
  const at: V3 = [0.118, TOP, 0.075], body = kit.lathe([[0, 0.002], [0.019, 0], [0.021, 0.004], [0.027, 0.02], [0.03, 0.044], [0.0305, 0.05], [0.0285, 0.05], [0.025, 0.022], [0.017, 0.007], [0, 0.006]], { segments: 26 });
  const handle = kit.tube([[0.027, 0.041, 0], [0.043, 0.041, 0], [0.047, 0.028, 0], [0.04, 0.016, 0], [0.025, 0.014, 0]], 0.0032, { radial: 7 });
  const spoon = kit.tube([[-0.008, 0.012, 0], [-0.024, 0.052, -0.005], [-0.042, 0.088, -0.009]], 0.0016, { radial: 6 }), place = (g: BufferGeometry, turn = 0) => kit.place(g, { at, rotate: [0, turn, 0] });
  const matches = [[0.085, 0.135, 28], [0.1, 0.146, -14]].map(([x, z, turn]) => kit.paint(kit.place(kit.bevelBox(0.03, 0.002, 0.002, { bevel: 0, rim: 0 }), { at: [x, TOP + 0.0012, z], rotate: [0, turn, 0] }), { tone: -1, where: ([px]) => (px > x ? 1 : 0) }));
  return { clay: place(kit.merge(body, handle), -35), spoon: place(spoon, 20), matches };
}

/** Im Fach: zwei Bücher, darauf ein Ölkännchen zum Nachfüllen */
function stored(kit: Kit): { leather: BufferGeometry[]; paper: BufferGeometry[]; can: BufferGeometry[] } {
  const low = placeBook(kit, lyingBook(kit, { size: [0.2, 0.145, 0.038], tone: 0.55, worn: 0.5, seed: "unten" }), [-0.012, 0.13, 0.055], 4), high = placeBook(kit, lyingBook(kit, { size: [0.17, 0.12, 0.026], tone: -0.35, seed: "oben" }), [-0.026, 0.168, 0.05], -9);
  const at: V3 = [0.075, 0.13, 0.085], body = kit.lathe([[0, 0], [0.027, 0], [0.029, 0.004], [0.029, 0.03], [0.026, 0.036], [0.009, 0.06], [0.0075, 0.068], [0, 0.068]], { segments: 26 });
  const spout = kit.tube([[0, 0.064, 0], [0.004, 0.09, 0], [0.018, 0.118, 0]], 0.0035, { radial: 8, taper: (t) => 1 - 0.55 * t }), handle = kit.tube([[-0.027, 0.03, 0], [-0.043, 0.034, 0], [-0.043, 0.052, 0], [-0.01, 0.056, 0]], 0.0024, { radial: 6 });
  return { leather: [low.cover, high.cover], paper: [low.pages, high.pages], can: [body, spout, handle].map((g) => kit.place(g, { at: [at[0] + 0.02, at[1], at[2] + 0.02], rotate: [0, -30, 0] })) };
}

/** Vitas silberne Haarspange, erst abends abgelegt */
function clip(kit: Kit): BufferGeometry {
  const leaf: V2[] = [[-0.034, 0], [-0.02, -0.0065], [0.004, -0.0085], [0.026, -0.005], [0.036, 0], [0.026, 0.005], [0.004, 0.0085], [-0.02, 0.0065]];
  const body = kit.deform(kit.refine(kit.extrude(leaf, { depth: 0.002, bevel: 0.0007, segments: 1, rim: 0 }), 0.008), (p) => { p.z += 0.006 * (1 - (p.x / 0.036) ** 2); });
  return kit.merge([body, kit.tube([[-0.03, 0, 0.001], [0, 0, 0.001], [0.033, 0, 0.001]], 0.0009, { radial: 5 }), ...[-0.012, 0.004, 0.019].map((x) => kit.place(kit.lathe([[0, 0], [0.0022, 0], [0, 0.0022]], { segments: 8 }), { at: [x, 0, 0.0075], rotate: [90, 0, 0] }))].map((g) => kit.place(kit.place(g, { rotate: [-90, 0, 0] }), { at: [-0.113, TOP + 0.0005, 0.115], rotate: [0, 32, 0] })));
}

export default defineAsset({
  id: "nachttisch",
  budget: { triangles: 60000, size: [0.36, 0.61, 0.375], tolerance: 0.03 },
  build(kit) {
    kit.ambient({ distance: 0.2, growth: 0.05, detail: 0.1, ground: true, wall: true });
    const { wood, inside, brass, slit } = drawer(kit), { clay, spoon, matches } = cup(kit), shelf = stored(kit), small = { castShadow: false };
    const top = plate(kit), frame = carcass(kit).map((g) => walnut(kit, g, 0.05)), glow = kit.mesh(slit, "leuchten-gold", small);
    glow.userData.glow = 0;
    const chest = kit.group(kit.mesh(kit.merge([...wood.map((g) => walnut(kit, g, 0.05)), ...inside.map((g) => walnut(kit, g, 0.55, { wear: 0.3 }))]), "holz-dunkel"), kit.mesh(kit.merge(brass), "messing"), kit.pivot("spaltlicht", [0, 0, 0], glow));
    chest.name = "lade"; // ohne Präfix: Ihn bewegt der Clip
    const shelfCover = kit.merge(shelf.leather);
    shelfCover.userData.painted = true;
    top.userData.painted = true;
    return kit.group(
      kit.mesh(kit.merge(frame), "holz-dunkel"),
      chest,
      kit.hotspot("hotspot-schublade", kit.place(kit.bevelBox(W + 0.02, 0.24, 0.12, { bevel: 0, rim: 0 }), { at: [0, DRAWER.y, 0.17] })),
      // Eigene Knoten: Was auf der Platte steht, soll sie nicht zu schwarzen Flecken verdecken.
      kit.pivot("platte", [0, 0, 0], kit.mesh(top, "holz-dunkel")),
      kit.pivot("tasse", [0, 0, 0], kit.mesh(kit.paint(clay, { tone: 0.6 }), "stein"), kit.mesh(kit.merge(spoon, ...shelf.can), "messing"), kit.mesh(kit.merge(...matches, ...shelf.paper), "papier", small), kit.mesh(shelfCover, "leder")),
      kit.part("haarspange", kit.mesh(kit.paint(clip(kit), { wear: 0.8 }), "eisen-matt", small)),
    );
  },
  clips: () => [drawerClip()],
});
