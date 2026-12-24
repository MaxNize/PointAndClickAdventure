// Podest für das Siegel im Licht des Oberlichts: Marmorsockel mit vergoldeter Kartusche in jedem Spiegel und Messingkante am Fuß, darauf ein rotes Samtkissen mit goldener Kordelnaht.
// Das Siegel steht mit seiner Halterung auf 70 cm, dort ist das Kissen eingedrückt.
import { defineAsset } from "../kit/index.ts";
import { finish, type V2, type V3 } from "../kit/solid.ts";
import { field } from "../galerie-huelle/relief.ts";
import { cartouche } from "../gemaelde/schnitzwerk.ts";

const TOP = 0.7, HALF = 0.165, SEAM = 0.653;
const clamp = (v: number) => Math.max(0, Math.min(1, v));

/** Kissen: zwischen den Ecken eingezogen, prall, in der Mitte unter der Halterung flach gedrückt. `side` 1 oben, −1 unten. */
function pillow(u: number, v: number, side: number): V3 {
  const pull = 1 - 0.07 * (1 - Math.abs(u) ** 2.4) * Math.abs(v) - 0.07 * (1 - Math.abs(v) ** 2.4) * Math.abs(u), full = ((1 - Math.abs(u) ** 3.2) * (1 - Math.abs(v) ** 3.2)) ** 0.55;
  const crease = 0.004 * Math.sin(Math.atan2(v, u) * 12) * clamp(Math.hypot(u, v) * 1.6 - 0.5) * full, rise = side > 0 ? Math.min(TOP - SEAM - 0.001 + 0.006 * clamp(Math.hypot(u * 1.1, v * 1.6) * 2 - 0.7), 0.056 * full) + crease : -0.028 * full;
  return [u * HALF * pull, SEAM + rise, v * HALF * pull];
}

export default defineAsset({
  id: "siegelpodest",
  budget: { triangles: 6000, size: [0.44, TOP + 0.01, 0.44], tolerance: 0.02 },
  build(kit) {
    kit.ambient({ distance: 0.25, growth: 0 });
    const n = 14, stops = Array.from({ length: n + 1 }, (_, i) => Math.sin(((i / n) * 2 - 1) * Math.PI / 2) * 0.35 + ((i / n) * 2 - 1) * 0.65);
    const face = (side: number) => finish({ points: stops.flatMap((v) => stops.flatMap((u) => pillow(u, v, side))), index: Array.from({ length: n * n }, (_, i) => { const k = Math.floor(i / n) * (n + 1) + (i % n), q = [k, k + n + 1, k + 1, k + 1, k + n + 1, k + n + 2]; return side > 0 ? q : q.reverse(); }).flat() }, { crease: 70 });
    const cushion = kit.merge(face(1), face(-1));
    kit.paint(cushion, { tone: 0.85 }); kit.paint(cushion, { wear: 0.25, where: ([x, y, z]) => (y > SEAM ? clamp(1 - Math.hypot(x, z) / 0.1) : 0) });
    cushion.userData.painted = true;
    const edge = [...stops.slice(0, -1).map((u): V2 => [u, -1]), ...stops.slice(0, -1).map((v): V2 => [1, v]), ...stops.slice(1).reverse().map((u): V2 => [u, 1]), ...stops.slice(1).reverse().map((v): V2 => [-1, v])].filter((_, i) => i % 2 === 0);
    const piping = kit.tube(edge.map(([u, v]) => pillow(u, v, 1)), 0.0065, { closed: true, bend: 0, radial: 5 }), tassels = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => kit.place(kit.tassel({ length: 0.075, radius: 0.012, strands: 7, seed: `${u}${v}` }), { at: [u * (HALF + 0.007), SEAM + 0.002, v * (HALF + 0.007)] }));

    // Sockel: Plinthe, Schaft mit vier Spiegeln, Deckplatte. Unter der Deckplatte ein Messingband.
    const block = (y0: number, y1: number, w: number, bevel = 0.008) => kit.place(kit.bevelBox(w, y1 - y0, w, { bevel, segments: 1, rim: 0 }), { at: [0, (y0 + y1) / 2, 0] }), shaft = 0.3, sides = [0, 90, 180, 270];
    const panels = sides.map((turn) => { const a = (turn * Math.PI) / 180; return kit.place(field(shaft, 0.43, [[0, 0], [0.04, 0], [0.05, -0.012], [0.06, -0.014], [0.068, -0.006]]), { at: [Math.sin(a) * (shaft / 2), 0.315, Math.cos(a) * (shaft / 2)], rotate: [0, turn, 0] }); });
    const stone = [block(0, 0.075, 0.44), block(0.07, 0.1, 0.385, 0.01), ...panels, block(0.53, 0.56, 0.345, 0.01), block(0.578, 0.624, 0.425, 0.009)].map((g) => { kit.paint(g, { tone: -0.3 }); kit.paint(g, { wear: 0.5, where: ([x, y, z], m) => clamp(1.6 - 2 * Math.max(...m.map(Math.abs))) * (0.3 + 0.7 * kit.noise(x * 9, y * 9, z * 9)) }); g.userData.painted = true; return g; });
    const crest = cartouche(kit, 0.034, 0.05, 0.6), crests = sides.map((turn) => { const a = (turn * Math.PI) / 180, g = kit.place(crest, { at: [Math.sin(a) * (shaft / 2 - 0.007), 0.32, Math.cos(a) * (shaft / 2 - 0.007)], rotate: [0, turn, 0] }); kit.paint(g, { dirt: 0.8, where: (_, n) => clamp(0.8 - (n[0] * Math.sin(a) + n[2] * Math.cos(a))) }); g.userData.painted = true; return g; });
    return kit.group(...stone.map((g) => kit.mesh(g, "stein")), kit.mesh(kit.merge(block(0.558, 0.58, 0.37, 0.005), block(0.069, 0.079, 0.4, 0.003)), "messing"), kit.mesh(cushion, "samt"), kit.mesh(kit.merge(piping, ...tassels, ...crests), "gold"));
  },
});
