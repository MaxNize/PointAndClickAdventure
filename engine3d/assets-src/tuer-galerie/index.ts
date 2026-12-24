// Tür zur Galerie. Steht immer offen: Das Blatt ist fest in die Rotunde geklappt und mit einem Keil gehalten, in der
// Öffnung hängt ein Lichtschleier. Die Standardkamera
// sieht die eine Seite des Blatts, vom Brunnen aus sieht man die andere: Beide haben Kassetten mit Diamantspitzen und Gold.
// Saal: Rahmen aus dunklem Holz mit Goldbogen und Gebälk. Gemeinsames: kit/doorway.ts.
import type { BufferGeometry } from "three";
import { defineAsset } from "../kit/index.ts";
import { turned } from "../kit/fittings.ts";
import type { V2, V3 } from "../kit/solid.ts";
import { archivolt, archLine, archPlate, block, doorTargets, edges, fromHall, knuckle, lamp, leafPivot, LEAF, lining, medallion, MEDALLION, near, own, pintle, rotundaFrame, sill } from "../kit/doorway.ts";
import { COFFERS, GRID, isArch, rings } from "./coffers.ts";
import { veil } from "./veil.ts";

/** Schlüsselloch, im Uhrzeigersinn. */
const KEYHOLE: V2[] = [[-0.0025, 0.001], [-0.005, 0.005], [-0.003, 0.01], [0.003, 0.01], [0.005, 0.005], [0.0025, 0.001], [0.0025, -0.013], [-0.0025, -0.013]];
const SIDE = 1, OPEN = -100, HINGES = [0.4, 1.68], KNOB: V2 = [0.478, 1.13];

export default defineAsset({
  id: "tuer-galerie",
  budget: { triangles: 11000, size: [1.47, 3.13, 1.64], tolerance: 0.12 },
  build(kit) {
    kit.ambient({ distance: 0.3, growth: 0.03, detail: 0.2, wall: false });
    const { half, front, back, bottom } = LEAF, threshold = sill(kit), shield = medallion(kit), behind = (g: BufferGeometry, z: number = back) => fromHall(kit, g, z);
    const wood = (g: BufferGeometry, tone: number, along: "x" | "y" = "y", shift = 0, wear = 0.55) => edges(kit, kit.paint(kit.uv(g, "grain", { along, offset: [shift, shift * 0.37] }), { tone }), wear);

    // Gerüst des Blatts: ein Stück mit acht Löchern, Querhölzer 1,5 mm davor, damit die Faser dort waagerecht läuft
    const frame = wood(kit.place(kit.extrude({ outline: archLine(half, bottom, 14), holes: COFFERS.map((c) => c(0).reverse()) }, { depth: front - back - 0.003, bevel: 0.004, segments: 1, rim: 0 }), { at: [0, 0, back + 0.0015] }), -0.35);
    const wide = GRID.reach - GRID.middle - 0.004, gaps = [...GRID.rows.slice(0, -1).map((r, i) => [r[1], GRID.rows[i + 1]![0]]), [GRID.rows.at(-1)![1], GRID.arch]] as const;
    const rails = (tone: number) => gaps.flatMap(([a, b], i) => [-1, 1].map((s) => wood(kit.place(block(wide, b - a - 0.004, 0.004, 0.002), { at: [s * (GRID.middle + GRID.reach) / 2, (a + b) / 2, 0] }), tone, "x", i * 0.7 + s)));
    const foot = (tone: number) => { const g = kit.refine(kit.place(block(2 * half - 0.05, 0.15, 0.005, 0.002), { at: [0, 0.112, 0] }), 0.4); return edges(kit, kit.paint(kit.paint(kit.uv(g, "grain", { along: "x", offset: [0.4, 2] }), { tone }), { dirt: 0.6, where: ([, y]) => near(y, 0.02, 0.14) }), 0.7); };

    // Füllungen, Tiefe von der Fläche des Gerüsts aus.
    const floor = -0.02, tip = 0.014, fill = (i: number) => rings(COFFERS[i]!, [[-0.004, floor], [0.03, floor], [0.036, floor + 0.006], [isArch(i) ? 0.115 : 0.17, tip - 0.003]], tip, 8);
    const panel = (i: number) => { const g = kit.uv(fill(i), "grain", { along: "y", offset: [i * 0.83, i * 0.21] }); kit.paint(g, { tone: [-0.1, -0.25, 0, -0.18, -0.22, -0.06, -0.16, -0.02][i]! }); return own(kit.paint(g, { wear: 0.5, where: ([, , z]) => Math.max(0, (z - 0.006) / 0.007) })); };
    const bead = (i: number) => rings(COFFERS[i]!, [[0.0005, floor + 0.002], [0.001, floor + 0.011], [0.007, floor + 0.0145], [0.0125, floor + 0.011], [0.0135, floor + 0.0055], [0.019, floor + 0.0055], [0.02, floor]], undefined, 40);
    const each = <T,>(f: (i: number) => T): T[] => COFFERS.map((_, i) => f(i));
    const rosette = turned([[0, 0.014], [0.007, 0.013], [0.012, 0.006], [0.019, 0.01], [0.027, 0.004], [0.031, 0]], { segments: 8 }), studs = gaps.map(([a, b]) => kit.place(rosette, { at: [0, (a + b) / 2, 0.001] }));

    // Knauf auf beiden Seiten, darunter ein Schlüsselschild. Vom Saal aus läuft x andersherum.
    const knob = (s: 1 | -1): BufferGeometry[] => [
      kit.place(turned([[0, 0], [0.032, 0], [0.031, 0.005], [0.022, 0.008], [0.011, 0.012], [0.01, 0.03], [0.02, 0.036], [0.028, 0.046], [0.028, 0.056], [0.019, 0.065], [0, 0.068]], { segments: 12 }), { at: [s * KNOB[0], KNOB[1], 0] }),
      kit.place(kit.extrude({ outline: kit.circle(0.017, 12).map(([x, y]): V2 => [x, y * 1.7]), holes: [KEYHOLE] }, { depth: 0.004, bevel: 0.001, segments: 1, rim: 0 }), { at: [s * KNOB[0], KNOB[1] - 0.085, 0] }),
    ];
    const straps = HINGES.flatMap((y): BufferGeometry[] => [kit.place(block(0.05, 0.1, 0.03, 0.002), { at: [-0.499, y, front] }), kit.place(kit.bevelBox(0.03, 0.1, 0.012, { bevel: 0 }), { at: [-0.536, y, 0.039] }), knuckle(kit, SIDE, y, 0.12)]);
    // Der Keil: Er steckt unter dem freien Ende und schaut zum Brunnen hin heraus
    const wedge = kit.paint(kit.place(kit.extrude([[-0.03, 0.001], [0.15, 0.001], [0.15, 0.005], [-0.03, 0.036]], { depth: 0.05, bevel: 0.0015, segments: 1, rim: 0, center: true }), { at: [0.36, 0, -0.085], rotate: [0, 90, 0] }), { tone: 0.35 });

    // Schleier: ein Bogen aus Licht mitten in der Laibung, unten in der Mitte am hellsten
    const light = kit.mesh(veil(kit), "himmel", { castShadow: false }), curtain = kit.pivot("schleier", [0, 0, 0], light);
    light.userData.glow = 0.75;
    curtain.rotation.x = Math.PI / 2;

    // Rahmen im Saal, von dort aus gebaut: Lisenen auf Sockeln, Bogenplatte mit Goldstab, darüber ein Gebälk mit Schrift
    const w = 0.695, h = 2.44, i = 0.6, casing = wood(kit.extrude([[-w, 0], [-w, h], [w, h], [w, 0], [i, 0], [i, h - 0.075], [-i, h - 0.075], [-i, 0]], { depth: 0.07, bevel: 0.009, segments: 1, rim: 0 }), -0.2, "y", 0.4);
    const plate = wood(archPlate(kit, { hole: 0.505, half: 0.66, top: 2.4, depth: 0.028 }), 0.3, "y", 0.9), feet = [-1, 1].map((s) => wood(kit.place(block(0.112, 0.2, 0.084, 0.008), { at: [s * 0.644, 0.1, 0] }), -0.35));
    const beam = ([[1.38, 0.028, 0.08, h + 0.006], [1.34, 0.135, 0.056, h + 0.085], [1.36, 0.022, 0.068, h + 0.158], [1.38, 0.02, 0.079, h + 0.178], [1.398, 0.026, 0.0885, h + 0.2]] as const).map(([wide2, tall, deep, y], k) => wood(kit.place(block(wide2, tall, deep, 0.005), { at: [0, y, 0] }), k === 1 ? -0.3 : -0.1, "x", k * 0.6, 0.7));
    const gilt = archivolt([[0, 0.01], [0, 0.03], [0.01, 0.042], [0.022, 0.042], [0.03, 0.034], [0.044, 0.038], [0.052, 0.034], [0.058, 0.024]], 0.496, { bottom: 0, legs: [], stones: 8, groove: 0 });
    const thread = kit.place(block(1.352, 0.008, 0.0745, 0.003), { at: [0, h + 0.168, 0] }), letters = kit.place(kit.text7("ROTUNDE", { height: 0.062, depth: 0.008, spacing: 0.5, bevel: 0 }), { at: [0, h + 0.054, 0.055] }), corners = [-1, 1].map((s) => kit.place(rosette, { at: [s * 0.54, 2.29, 0.0275], scale: [1.35, 1.35, 1.2] }));

    // Medaillon: Bilderrahmen mit Berglinie
    const hung = (g: BufferGeometry, z = 0): BufferGeometry => kit.place(g, { at: [0, MEDALLION[1], MEDALLION[2] + z] }), box = (a: number, b: number) => kit.rect(a, b);
    const picture = [hung(kit.extrude({ outline: box(0.196, 0.15), holes: [box(0.152, 0.106)] }, { depth: 0.018, bevel: 0.005, segments: 1, rim: 0 }), -0.004), hung(kit.extrude([[-0.074, -0.05], [0.074, -0.05], [0.074, -0.012], [0.05, 0.018], [0.03, -0.004], [-0.012, 0.036], [-0.05, -0.006], [-0.074, -0.018]], { depth: 0.008, bevel: 0.002, segments: 1, rim: 0 }), -0.006)];
    const spot: V3 = [0.042, 0.032, -0.004], sun = kit.place(turned([[0, 0.004], [0.008, 0.003], [0.01, 0]], { segments: 10 }), { at: [spot[0], MEDALLION[1] + spot[1], MEDALLION[2] + spot[2]] });

    const leaf = leafPivot(kit, "fluegel", SIDE,
      kit.mesh(own(kit.merge(frame, foot(-0.35), ...rails(-0.28).map((g) => own(kit.place(g, { at: [0, 0, front - 0.0025] }))), ...[...rails(-0.28), foot(-0.35)].map((g) => own(behind(g, back + 0.0025))))), "holz-dunkel"),
      // Als `pivot:`, sonst verdecken Gerüst und Leisten die wenigen Punkte der Füllungen und machen schwarze Flecken
      kit.pivot("fuellung", [0, 0, 0], kit.mesh(own(kit.merge(...each((k) => own(kit.place(panel(k), { at: [0, 0, front] }))), ...each((k) => own(behind(panel(k)))))), "holz-dunkel")),
      kit.mesh(kit.merge(...[...each(bead), ...studs].flatMap((g) => [kit.place(g, { at: [0, 0, front] }), behind(g)])), "gold"),
      kit.mesh(kit.merge(...knob(1).map((g) => kit.place(g, { at: [0, 0, front] })), ...knob(-1).map((g) => behind(g)), ...straps), "messing"), kit.mesh(own(wedge), "holz"));
    leaf.rotation.y = (OPEN * Math.PI) / 180;

    return kit.group(
      // Ohne Schmutz in den Kehlen: `stein` macht daraus Kalkflecken, und `merge` verliert das Zeichen, dass schon bemalt ist
      kit.mesh(kit.paintWear(kit.merge(...rotundaFrame(kit), threshold.stone), { amount: 0.5, dirt: 0 }), "stein"),
      kit.mesh(own(kit.merge(wood(lining(kit), -0.5, "y", 0.2), ...[plate, casing, ...feet, ...beam].map((g) => own(fromHall(kit, g))))), "holz-dunkel"),
      kit.mesh(kit.merge([gilt, thread, letters, ...corners].map((g) => fromHall(kit, g))), "gold"),
      kit.mesh(kit.merge(threshold.rail, ...HINGES.map((y) => pintle(kit, SIDE, y, 0.12))), "messing"),
      kit.mesh(kit.merge(shield.rim, ...picture, sun), "kupfer"), kit.mesh(shield.ground, "gusseisen"), ...lamp(kit, "tuer-galerie"),
      curtain, leaf,
      ...doorTargets(kit, "hotspot-tuer-galerie", "hotspot-tuer-foyer"),
    );
  },
});
