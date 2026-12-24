// Tür zur Bühne. Rotunde: gepolsterter Samt im Rautenmuster, Messingnägel, Zuggriff, zwei Masken im Medaillon.
// Saal: Kassetten mit Goldleiste, Stoßstange und Trittblech, Rahmen mit Goldbogen. Gemeinsames: kit/doorway.ts.
import type { BufferGeometry } from "three";
import { defineAsset } from "../kit/index.ts";
import { turned } from "../kit/fittings.ts";
import type { Kit } from "../kit/types.ts";
import type { V2 } from "../kit/solid.ts";
import { along, archivolt, archLine, archPlate, block, doorTargets, edges, fromHall, heads, knuckle, lamp, leafPivot, LEAF, lining, medallion, MEDALLION, near, own, pintle, rotundaFrame, sill } from "../kit/doorway.ts";
import { padding, PAD } from "./padding.ts";

const SIDE = -1, HINGES = [0.38, 1.7], GRIP: V2 = [-0.4, 1.12], BAR = 1.02;

/** Maske, 10 cm breit, Mitte im Ursprung: `mood` 1 lacht, −1 weint. */
function mask(kit: Kit, mood: 1 | -1): BufferGeometry {
  const brow = Array.from({ length: 5 }, (_, i): V2 => { const u = i / 2 - 1; return [u * 0.052, 0.046 + mood * 0.007 * (u * u - 0.5)]; });
  const chin = Array.from({ length: 7 }, (_, i): V2 => { const t = (Math.PI * i) / 6; return [0.05 * Math.cos(t) * (0.55 + 0.45 * Math.abs(Math.cos(t))), -0.012 - 0.056 * Math.sin(t)]; });
  const crescent = (x: number, y: number, w: number, bow: number, thick: number): V2[] => [...Array.from({ length: 5 }, (_, i): V2 => { const u = i / 2 - 1; return [x + u * w, y + bow * u * u]; }), ...Array.from({ length: 3 }, (_, i): V2 => { const u = 0.6 - i * 0.6; return [x + u * w, y + bow * u * u + thick * (1 - u * u)]; })];
  return kit.extrude({ outline: [...brow, ...chin], holes: [crescent(-0.022, 0.014 + mood * 0.004, 0.013, -mood * 0.006, 0.01), crescent(0.022, 0.014 + mood * 0.004, 0.013, -mood * 0.006, 0.01), crescent(0, mood > 0 ? -0.036 : -0.026, 0.028, mood * 0.016, mood > 0 ? 0.012 : 0.01)] }, { depth: 0.016, bevel: 0.004, segments: 1, rim: 0 });
}

export default defineAsset({
  id: "tuer-buehne",
  budget: { triangles: 11000, size: [1.44, 3.13, 0.75], tolerance: 0.12 },
  build(kit) {
    kit.ambient({ distance: 0.3, growth: 0.03, detail: 0.2, wall: false });
    const { half, front, back, bottom } = LEAF, threshold = sill(kit), shield = medallion(kit), behind = (g: BufferGeometry, z: number = back) => fromHall(kit, g, z);
    const wood = (g: BufferGeometry, tone: number, along: "x" | "y" = "y", shift = 0) => edges(kit, kit.paint(kit.uv(g, "grain", { along, offset: [shift, shift * 0.37] }), { tone }), 0.55);
    const ring = (outer: number, inner: number, low: number, sole: number, depth: number, steps = 12, bevel = 0.004) => kit.extrude({ outline: archLine(outer, low, steps), holes: [archLine(inner, sole, steps).reverse()] }, { depth, bevel, segments: 1, rim: 0 });

    // Blatt: Kern aus Holz, vorn ein Rahmen, zwischen seinen Leisten das Polster
    const core = wood(kit.place(kit.extrude(archLine(half, bottom, 12), { depth: 0.032, bevel: 0.003, segments: 1, rim: 0 }), { at: [0, 0, back + 0.012] }), -0.4);
    const rim = wood(kit.place(ring(half - 0.002, PAD.half, bottom + 0.002, PAD.bottom, 0.02), { at: [0, 0, front - 0.012] }), -0.25, "y", 0.3);
    const nails = kit.merge(heads(kit, along(PAD.half + 0.013, PAD.bottom - 0.013, 0.095), front + 0.0075, 0.0095), heads(kit, Array.from({ length: 9 }, (_, i): V2 => [(i - 4) * 0.091, PAD.bottom - 0.013]), front + 0.0075, 0.0095));
    const { cloth, buttons } = padding(kit), knobs = heads(kit, buttons.map(([x, y]): V2 => [x, y]), PAD.fold + 0.002, 0.0125);
    const kick = kit.place(block(0.9, 0.125, 0.005, 0.0015), { at: [0, 0.099, front + 0.007] }), kickPins = heads(kit, [-0.42, 0, 0.42].flatMap((x): V2[] => [[x, 0.05], [x, 0.148]]), front + 0.0115, 0.006);

    // Zuggriff vorn: gerade Stange auf langem Schild
    const [gx, gy] = GRIP, plate = kit.place(kit.extrude(kit.roundCorners(kit.rect(0.062, 0.42), 0.03, { segments: 4 }), { depth: 0.006, bevel: 0.002, segments: 1, rim: 0 }), { at: [gx, gy, front + 0.012] });
    const grip = [kit.tube([[gx, gy - 0.15, 0.03], [gx, gy - 0.15, 0.068], [gx, gy - 0.13, 0.078], [gx, gy + 0.13, 0.078], [gx, gy + 0.15, 0.068], [gx, gy + 0.15, 0.03]], 0.0095, { bend: 0, radial: 6 }), ...[-0.08, 0.08].map((y) => kit.place(kit.lathe([[0.009, -0.008], [0.0135, 0], [0.009, 0.008]], { segments: 10, bevel: 0 }), { at: [gx, gy + y, 0.078] })), ...[-0.15, 0.15].map((y) => kit.place(turned([[0, 0], [0.02, 0], [0.018, 0.008], [0.01, 0.012]], { segments: 12 }), { at: [gx, gy + y, front + 0.018] }))];

    // Saalseite: Rahmenhölzer, ein Riegel hinter der Stoßstange, darunter und darüber Füllungen mit Goldleiste
    const stiles = wood(ring(half - 0.002, 0.4, bottom + 0.002, 0.25, 0.012), -0.3, "y", 0.7), rail = wood(kit.place(block(0.82, 0.17, 0.0125, 0.004), { at: [0, BAR, 0] }), -0.2, "x", 0.2);
    const upper = archLine(0.372, BAR + 0.115, 12), lower = kit.rect(0.744, 0.63), bead = (line: V2[], gap: number) => kit.extrude({ outline: line, holes: [gap ? archLine(0.372 - gap, BAR + 0.115 + gap, 12).reverse() : kit.rect(0.72, 0.606)] }, { depth: 0.007, bevel: 0.003, segments: 1, rim: 0 });
    const beads = [bead(upper, 0.012), kit.place(bead(lower, 0), { at: [0, BAR - 0.43, 0] })], fields = [wood(kit.place(kit.extrude(archLine(0.3, BAR + 0.185, 12), { depth: 0.008, bevel: 0.007, segments: 1, rim: 0 }), { at: [0, 0, 0.001] }), -0.1, "y", 1.1), wood(kit.place(kit.extrude(kit.rect(0.6, 0.486), { depth: 0.008, bevel: 0.007, segments: 1, rim: 0 }), { at: [0, BAR - 0.43, 0.001] }), -0.12, "y", 1.6)];
    // Stoßstange: Messingrohr in zwei Gehäusen, in der Mitte blank gegriffen
    const pole = kit.paint(kit.place(kit.lathe([[0, -0.37], [0.0145, -0.37], [0.0145, -0.12], [0.0145, 0.12], [0.0145, 0.37], [0, 0.37]], { segments: 12, bevel: 0 }), { at: [0, BAR, 0.062], rotate: [0, 0, 90] }), { wear: 0.7, where: ([x]) => near(x, 0, 0.34) });
    const housings = [-0.385, 0.385].map((x) => kit.place(block(0.06, 0.12, 0.082, 0.008), { at: [x, BAR, 0.01] })), tread = kit.place(block(0.86, 0.165, 0.0055, 0.0015), { at: [0, 0.135, 0.0105] }), treadPins = heads(kit, [-0.4, 0, 0.4].flatMap((x): V2[] => [[x, 0.066], [x, 0.204]]), 0.0155, 0.006);

    // Rahmen im Saal: dunkles Holz, so tief wie der Sockel der Wand vorsteht, innen ein Bogen aus Gold
    const w = 0.695, h = 2.5, i = 0.618, casing = wood(kit.extrude([[-w, 0], [-w, h], [w, h], [w, 0], [i, 0], [i, h - 0.077], [-i, h - 0.077], [-i, 0]], { depth: 0.078, bevel: 0.012, segments: 1, rim: 0 }), -0.15, "y", 0.4);
    const panel = wood(archPlate(kit, { hole: 0.505, half: 0.66, top: 2.46, depth: 0.03 }), 0.1, "y", 0.9), cap = wood(kit.place(block(1.4, 0.05, 0.088, 0.01), { at: [0, h - 0.005, 0] }), 0, "x", 0.1);
    const gilt = archivolt([[0, 0.012], [0, 0.036], [0.012, 0.05], [0.026, 0.05], [0.034, 0.04], [0.048, 0.044], [0.058, 0.04], [0.064, 0.026]], 0.496, { bottom: 0, legs: [], stones: 5, groove: 0 }), inside = wood(lining(kit), -0.55, "y", 0.2);
    const rosettes = [-1, 1].map((s) => kit.place(turned([[0, 0.012], [0.012, 0.012], [0.02, 0.004], [0.03, 0.009], [0.042, 0.004], [0.046, 0]], { segments: 12 }), { at: [s * 0.545, 2.335, 0.03] }));

    const masks = [kit.place(mask(kit, 1), { at: [-0.064, MEDALLION[1] + 0.012, MEDALLION[2] + 0.002], rotate: [0, 0, 8], scale: [1.22, 1.22, 1] }), kit.place(mask(kit, -1), { at: [0.066, MEDALLION[1] - 0.012, MEDALLION[2] - 0.004], rotate: [0, 0, -9], scale: [1.22, 1.22, 1] })];
    const straps = HINGES.flatMap((y): BufferGeometry[] => [kit.place(block(0.05, 0.1, 0.03, 0.002), { at: [0.499, y, front] }), kit.place(kit.bevelBox(0.03, 0.1, 0.012, { bevel: 0 }), { at: [0.536, y, 0.039] }), knuckle(kit, SIDE, y, 0.12)]);
    return kit.group(
      // Ohne Schmutz in den Kehlen: `stein` macht daraus Kalkflecken, und `merge` verliert das Zeichen, dass schon bemalt ist
      kit.mesh(kit.paintWear(kit.merge(...rotundaFrame(kit), threshold.stone), { amount: 0.5, dirt: 0 }), "stein"),
      kit.mesh(own(kit.merge(inside, ...[panel, casing, cap].map((g) => own(fromHall(kit, g))))), "holz-dunkel"),
      kit.mesh(kit.merge([gilt, ...rosettes].map((g) => fromHall(kit, g))), "gold"),
      kit.mesh(kit.merge(threshold.rail, ...HINGES.map((y) => pintle(kit, SIDE, y, 0.12))), "messing"),
      kit.mesh(kit.merge(shield.rim, ...masks), "kupfer"), kit.mesh(shield.ground, "gusseisen"), ...lamp(kit, "tuer-buehne"),
      leafPivot(kit, "tuerblatt", SIDE,
        kit.mesh(own(kit.merge(core, rim, ...[stiles, rail, ...fields].map((g) => own(behind(g, back + 0.013))))), "holz-dunkel"),
        // Als `pivot:`, sonst verdecken Leiste und Knöpfe die wenigen Punkte des Samts und machen schwarze Flecken
        kit.pivot("polster", [0, 0, 0], kit.mesh(cloth, "samt")),
        kit.mesh(kit.merge(nails, knobs, kick, kickPins, plate, ...grip, ...straps, ...[pole, ...housings, tread, treadPins].map((g) => behind(g, back + 0.013))), "messing"),
        kit.mesh(kit.merge(beads.map((g) => behind(g, back + 0.013))), "gold")),
      ...doorTargets(kit, "hotspot-tuer-buehne", "hotspot-tuer-foyer"),
    );
  },
});
