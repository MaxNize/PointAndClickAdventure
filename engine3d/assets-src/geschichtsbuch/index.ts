// Gegenstand „Geschichtsbuch“: dickes Lehrbuch der Schule, durch viele Hände gegangen. Titel und Jahr stehen wörtlich in item.json.
// Auf dem Deckel klebt ein alter Suppenfleck, weitere Spritzer sitzen im Schnitt. Es steht, Deckel nach +Z, Rücken nach −X.
// Ursprung: Mitte der Standfläche.
import type { BufferGeometry } from "three";
import { defineAsset } from "../kit/index.ts";
import { finer } from "../kit/finer.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { crumbs, puddle, soaked, splashes } from "./suppe.ts";

const WIDE = 0.19, HIGH = 0.255, THICK = 0.068, COVER = 0.0055, FRONT = THICK / 2, MID = HIGH / 2, BANDS = [0.038, 0.083, 0.172, 0.217];

export const TITLE = ["Geschichte", "der", "Alchemie"] as const, YEAR = "409";

const leathern = (kit: Kit, g: BufferGeometry) => { const worn = kit.paintWear(kit.paint(g, { tone: -0.15, wear: 1, dirt: 0.12 }), { amount: 0.3, dirt: 0.55, radius: 0.012 }); worn.userData.painted = true; return worn; };

/** Deckel. Die offenen Ecken sind vom Tragen leicht nach außen gebogen. */
const board = (kit: Kit, side: 1 | -1) => kit.deform(kit.place(kit.refine(kit.bevelBox(WIDE, HIGH, COVER, { bevel: 0.0019, segments: 2, rim: 0 }), side > 0 ? 0.0105 : 0.05), { at: [0, MID, side * (FRONT - COVER / 2)] }), (p) => {
  const open = Math.max(0, p.x / WIDE + 0.5) * Math.abs(p.y - MID) / MID;
  p.z += side * 0.0028 * open ** 4;
});

/** Wölbung des Rückens als Linie [z, x], `out` liegt außen darauf */
const spineLine = (out: number): V2[] => Array.from({ length: 15 }, (_, i) => { const a = (i / 7 - 1) * 1.36; return [(FRONT - 0.0012 + out) * Math.sin(a) / Math.sin(1.36), -WIDE / 2 + 0.004 - (0.0115 + out) * Math.cos(a)]; });

function spine(kit: Kit): BufferGeometry[] {
  const line = spineLine(0), shell: V2[] = [...line, ...[...line].reverse().map(([z, x]): V2 => [z * 0.88, x + 0.0042])];
  // Umriss in [z, x], extrudiert nach oben
  const back = kit.place(kit.extrude(shell.map(([z, x]): V2 => [x, -z]).reverse(), { depth: HIGH - 0.003, bevel: 0.0007, segments: 1, rim: 0 }), { rotate: [-90, 0, 0], at: [0, 0.0015, 0] });
  return [back, ...BANDS.map((y) => kit.tube(spineLine(0.0006).map(([z, x]): V3 => [x, y, z]), 0.0042, { radial: 8 }))];
}

/** Lagen, keine liegt wie die andere. Dazu gequollene Blätter vorn, wo die Suppe hineinlief. */
function pages(kit: Kit): BufferGeometry {
  const random = kit.rng("lagen"), many = 19, deep = (THICK - 2 * COVER) / many;
  return kit.merge(Array.from({ length: many }, (_, i) => {
    const inset = 0.006 + random() * 0.0022, w = WIDE - 0.006 - inset, z = -FRONT + COVER + deep * (i + 0.5), wet = i > many - 4;
    const block = kit.bevelBox(w, HIGH - 0.011 - random() * 0.0016, deep * 0.96, { bevel: 0, rim: 0 }), leaf = wet ? kit.refine(block, 0.022) : block;
    const put = kit.place(leaf, { at: [WIDE / 2 - inset - w / 2, MID + (random() - 0.5) * 0.0012, z] });
    return kit.paint(kit.paint(put, { tone: 0.1 + random() * 0.5, dirt: 0.15 + random() * 0.3 }), { dirt: 0.9, tone: -0.6, where: (p) => (wet ? soaked(p) : 0) });
  }));
}

/** Metallecken, vorn und hinten, um die Kante des Deckels gelegt */
function corners(kit: Kit): BufferGeometry[] {
  const shape: V2[] = [[0, 0], [0.043, 0], [0.04, 0.0065], [0.028, 0.01], [0.021, 0.021], [0.01, 0.028], [0.0065, 0.04], [0, 0.043]];
  return ([1, -1] as const).flatMap((face) => ([1, -1] as const).flatMap((sx) => ([1, -1] as const).map((sy) => {
    const outline = shape.map(([a, b]): V2 => [sx * (WIDE / 2 + 0.0009 - a), MID + sy * (MID + 0.0009 - b)]);
    return kit.place(kit.extrude(sx * sy > 0 ? outline : [...outline].reverse(), { depth: COVER + 0.0032, bevel: 0.0008, segments: 2, rim: 0 }), { at: [0, 0, face > 0 ? FRONT - COVER - 0.0008 : -FRONT - 0.0024] });
  })));
}

const nails = (kit: Kit, face: 1 | -1) => kit.rivets([1, -1].flatMap((sx) => [1, -1].flatMap((sy) => ([[0.0095, 0.0095], [0.031, 0.005], [0.005, 0.031]] as const).map(([a, b]): V3 => [sx * (WIDE / 2 - a), MID + sy * (MID - b), face * (FRONT + 0.0024)]))), { radius: 0.0024, height: 0.0015, segments: 12, up: [0, 0, face] });

/** Der Einschlag als Beschlag: Stern mit Schweif, darunter die Linie des Bodens */
function emblem(kit: Kit): BufferGeometry[] {
  const at: V3 = [-0.012, 0.098, FRONT + 0.0002], star = Array.from({ length: 16 }, (_, i): V2 => { const a = (i / 16) * 2 * Math.PI + 0.2, r = i % 2 ? 0.0068 : i % 4 ? 0.0125 : 0.0165; return [Math.cos(a) * r, Math.sin(a) * r]; });
  const tail = [[-0.3, 0.03], [0, 0.043], [0.3, 0.03]].map(([off, long]) => kit.tube([0, 0.33, 0.66, 1].map((t): V3 => { const a = 0.82 + off! * (0.75 + t * 0.4), r = 0.0165 + long! * t; return [at[0] + Math.cos(a) * r, at[1] + Math.sin(a) * r, at[2]]; }), 0.0019, { radial: 8, taper: (t) => 1.15 - t }));
  return [kit.place(kit.extrude(star, { depth: 0.0021, bevel: 0.0008, segments: 1, rim: 0 }), { at }), ...tail];
}

/** Doppelter Rahmen, Titel und Jahr. Ohne Fase: Ihre schmalen Dreiecke funkeln weiß. */
function gilding(kit: Kit): BufferGeometry {
  const frame = [0.0145, 0.0185].map((inset, i) => { const x = WIDE / 2 - inset, y = MID - inset; return kit.tube(kit.roundCorners([[-x + 0.008, -y], [x, -y], [x, y], [-x + 0.008, y]], 0.02, { segments: 7 }).map(([a, b]): V3 => [a, MID + b, FRONT + 0.0001]), i ? 0.0006 : 0.0011, { closed: true, radial: 6 }); });
  const line = (text: string, y: number, height: number) => kit.place(kit.text7(text, { height, depth: 0.0011, weight: 0.19, bevel: 0 }), { at: [0.003, y, FRONT + 0.0004] });
  const back = kit.place(kit.text7(YEAR, { height: 0.0125, depth: 0.0011, weight: 0.17, bevel: 0 }), { at: [-WIDE / 2 - 0.0082, 0.121, 0], rotate: [0, -90, 0] });
  const gilt = kit.paint(kit.merge(...frame, line(TITLE[0], 0.2065, 0.0132), line(TITLE[1], 0.1885, 0.0098), line(TITLE[2], 0.165, 0.0155), line(YEAR, 0.0285, 0.0105), back), { wear: 0.12, tone: 0.7, dirt: 0 });
  gilt.userData.painted = true;
  return gilt;
}

/** Titelschild: schwarz gefärbtes Leder, darauf hält das Gold besser */
const shield = (kit: Kit) => { const g = kit.paint(kit.place(kit.bevelBox(0.139, 0.073, 0.0012, { bevel: 0.0005, segments: 1, rim: 0 }), { at: [0.003, 0.1905, FRONT + 0.0002] }), { tone: -0.5, wear: 0.05, dirt: 0.2 }); g.userData.painted = true; return g; };

export default defineAsset({
  id: "geschichtsbuch",
  budget: { triangles: 45000, size: [0.212, 0.257, 0.076], tolerance: 0.008 },
  build(kit) {
    kit.ambient({ distance: 0.05, growth: 0.02, detail: 0.05, ground: false, wall: false });
    const front = kit.paint(leathern(kit, board(kit, 1)), { dirt: 0.9, tone: -0.9, wear: 0, where: (p) => puddle(p) });
    front.userData.painted = true;
    const ribbon = kit.tube([[0.07, 0.17, 0.0245], [0.09, 0.168, 0.0246], [0.0985, 0.16, 0.025], [0.1005, 0.142, 0.026], [0.0995, 0.118, 0.0262]], 0.004, { profile: [[-0.0048, -0.0004], [0.0048, -0.0004], [0.0048, 0.0004], [-0.0048, 0.0004]], normal: [0, 0, 1] });
    const soup = kit.mesh(splashes(kit, FRONT), "leuchten-erde", { castShadow: false }), bits = kit.mesh(crumbs(kit, FRONT), "leuchten-orange", { castShadow: false });
    soup.userData.glow = 0.1; bits.userData.glow = 0.3;
    return kit.group(
      finer(kit, "band", 3.4, kit.mesh(front, "leder"), kit.mesh(leathern(kit, kit.merge(board(kit, -1), ...spine(kit))), "leder"), kit.mesh(shield(kit), "leder", { castShadow: false }), kit.mesh(pages(kit), "papier"), kit.mesh(ribbon, "samt", { castShadow: false })),
      // Eigener Knoten: Sonst dunkelt die Verdeckung das Leder unter Titel und Fleck
      kit.pivot("beschlag", [0, 0, 0], kit.mesh(kit.paintWear(kit.paint(kit.merge(...corners(kit), nails(kit, 1), nails(kit, -1), ...emblem(kit)), { dirt: 0.3 }), { amount: 0.9, dirt: 0.4, radius: 0.004 }), "messing"), kit.mesh(gilding(kit), "gold", { castShadow: false }), soup, bits),
    );
  },
});
