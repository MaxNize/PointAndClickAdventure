// Tür zum Maschinenraum. Rotunde: Stahlblatt mit Nietenrand, Bullauge, Schild mit roter Hand, Signallampe rot
// und grün. Maschinenraum: Bänder, Hebelgriff und Trittblech, Rahmen aus Winkelstahl. Gemeinsames: kit/doorway.ts.
import type { BufferGeometry, Object3D } from "three";
import { defineAsset } from "../kit/index.ts";
import { cast, turned } from "../kit/fittings.ts";
import type { Kit } from "../kit/types.ts";
import type { V2, V3 } from "../kit/solid.ts";
import { along, archHalf, archLine, archPlate, block, doorTargets, fromHall, heads, knuckle, leafPivot, LEAF, lining, medallion, MEDALLION, near, pintle, rotundaFrame, sill } from "../kit/doorway.ts";

const SIDE = -1, BANDS = [0.45, 1.78], EYE: V2 = [0, 1.5], EYE_R = 0.115, SIGN: V3 = [0, 1.1, 0], LEVER: V2 = [-0.4, 0.98], SEAM = 0.74;

/** Offene Hand, Finger nach oben, Mitte des Tellers im Ursprung, 20 cm hoch. */
function handOutline(): V2[] {
  const tip = (x: number, y: number, r: number, turn = 0): V2[] => [180, 135, 90, 45, 0].map((a) => { const t = ((a + turn) * Math.PI) / 180; return [x + r * Math.cos(t), y + r * Math.sin(t)]; });
  const fingers = ([[-0.045, 0.062, 0.0115], [-0.0165, 0.088, 0.0125], [0.0125, 0.094, 0.0125], [0.0405, 0.076, 0.012]] as const).flatMap(([x, y, r], i): V2[] => [...(i ? [[x - r, 0.008] as V2] : []), ...tip(x, y, r), [x + r, i < 3 ? 0.008 : -0.012]]);
  return [[-0.056, -0.045], ...fingers, [0.064, -0.002], ...tip(0.083, 0.02, 0.012, -38), [0.074, -0.05], [0.046, -0.084], [0.03, -0.094], [-0.03, -0.094], [-0.047, -0.08]];
}
/** Signallampe: zwei Linsen im Gussgehäuse, links rot, rechts grün. Welche brennt, bestimmt world3d (`tuerlampe`). */
function signal(kit: Kit): Object3D[] {
  const y = 3.02, box = kit.place(block(0.3, 0.13, 0.075, 0.012), { at: [0, y, -0.003] });
  const lens = (x: number, name: string, color: "leuchten-rot" | "leuchten-gruen") => kit.part(name, kit.mesh(kit.place(turned([[0.043, 0], [0.041, 0.012], [0.03, 0.024], [0.016, 0.031], [0, 0.033]], { segments: 16 }), { at: [x, y, 0.074] }), color, { castShadow: false }));
  const rings = [-0.07, 0.07].map((x) => kit.place(turned([[0.042, 0], [0.055, 0], [0.055, 0.012], [0.05, 0.02], [0.044, 0.018]], { segments: 16 }), { at: [x, y, 0.071] }));
  // Schirme: halbe Röhren über den Linsen, vorn schräg
  const hoods = [-0.07, 0.07].map((x) => kit.place(kit.extrude([...Array.from({ length: 7 }, (_, i): V2 => { const t = Math.PI * (1.06 - (1.12 * i) / 6); return [0.06 * Math.cos(t), 0.06 * Math.sin(t)]; }), ...Array.from({ length: 7 }, (_, i): V2 => { const t = Math.PI * (-0.06 + (1.12 * i) / 6); return [0.054 * Math.cos(t), 0.054 * Math.sin(t)]; })], { depth: 0.062, bevel: 0.001, segments: 1, rim: 0 }), { at: [x, y, 0.068] }));
  const pipe = kit.tube([[0, y - 0.06, 0.03], [0, y - 0.11, 0.03]], 0.012, { bend: 0, radial: 8 });
  return [kit.mesh(kit.merge(cast(kit.merge(box, ...hoods), { tone: -0.7, wear: 0.4 }), pipe, heads(kit, [[-0.13, y + 0.048], [0.13, y + 0.048], [-0.13, y - 0.048], [0.13, y - 0.048]], 0.071, 0.007)), "gusseisen"), kit.mesh(kit.merge(...rings), "messing"), lens(-0.07, "lampe-rot", "leuchten-rot"), lens(0.07, "lampe-gruen", "leuchten-gruen"), kit.marker("light", "tuer-maschinenraum", [0, y, 0.16], [0, -0.7, 0.7])];
}

export default defineAsset({
  id: "tuer-maschinenraum",
  budget: { triangles: 11000, size: [1.4, 3.13, 0.6], tolerance: 0.12 },
  build(kit) {
    kit.ambient({ distance: 0.3, growth: 0.02, detail: 0.2, wall: false });
    const { half, front, back, bottom } = LEAF, threshold = sill(kit), shield = medallion(kit), skin = 0.004, rear = back + 0.01;

    // Blatt: ein Blech mit Loch, vorn und hinten ein Nietenrand, vorn eine Stoßlasche
    const plate = kit.refine(kit.place(kit.extrude({ outline: archLine(half, bottom), holes: [kit.circle(EYE_R, 28).map(([x, y]): V2 => [x + EYE[0], y + EYE[1]])] }, { depth: skin - rear, bevel: 0.002, segments: 1, rim: 0 }), { at: [0, 0, rear] }), 0.5);
    kit.paint(plate, { tone: -0.25 });
    kit.paint(plate, { tone: 0.12, where: ([, y]) => (y > SEAM ? 1 : 0) });
    // Mehr Rost nur am Fuß, wo Wischwasser steht. Den Rest streut das Material
    kit.paint(plate, { dirt: 0.4, where: ([, y]) => near(y, 0, 0.3) });
    const rim = (inner: number, z: number, depth: number, low: number) => kit.place(kit.extrude({ outline: archLine(half - 0.004, bottom + 0.004, 14), holes: [archLine(inner, low, 14).reverse()] }, { depth, bevel: 0.002, segments: 1, rim: 0 }), { at: [0, 0, z] });
    const edge = cast(rim(0.452, skin - 0.001, 0.0095, 0.1), { wear: 0.75, tone: -0.35 }), lash = cast(kit.place(block(0.9, 0.085, 0.009, 0.002), { at: [0, SEAM, skin] }), { wear: 0.75, tone: -0.3 });
    const rivetsFront = kit.merge(heads(kit, along(0.486, 0.16, 0.16), front - 0.0025, 0.0125), heads(kit, [-0.38, -0.19, 0, 0.19, 0.38].map((x): V2 => [x, 0.062]), front - 0.0025, 0.0125), heads(kit, [-0.39, -0.26, -0.13, 0, 0.13, 0.26, 0.39].flatMap((x): V2[] => [[x, SEAM + 0.022], [x, SEAM - 0.022]]), skin + 0.0085, 0.009));

    // Bullauge: Messingring auf beiden Seiten, verschraubt, Glas in der Mitte
    const eye = turned([[EYE_R - 0.004, -0.01], [0.156, -0.01], [0.156, 0.008], [0.148, 0.017], [0.128, 0.017], [EYE_R - 0.004, 0.006]], { segments: 24 }), bolts = heads(kit, Array.from({ length: 6 }, (_, i): V2 => { const t = (Math.PI * (i + 0.5)) / 3; return [0.139 * Math.cos(t), 0.139 * Math.sin(t)]; }), 0.0165, 0.0085);
    const eyeAt = (g: BufferGeometry, z: number, turn = 0) => kit.place(g, { at: [EYE[0], EYE[1], z], rotate: [0, turn, 0] });
    const pane = kit.paint(eyeAt(turned([[0, -0.003], [EYE_R + 0.004, -0.003], [EYE_R + 0.004, 0.001], [0.07, 0.006], [0, 0.008]], { segments: 28 }), -0.014), { dirt: 0.4, where: ([x, y]) => Math.max(0, Math.hypot(x - EYE[0], y - EYE[1]) / EYE_R - 0.45) });

    // Schild: Blech mit Kupferrand, erhabene Hand in Rot, mit vier Schrauben
    const card = kit.roundCorners(kit.rect(0.27, 0.31), 0.03, { segments: 3 }), onSign = (g: BufferGeometry, z: number) => kit.place(g, { at: [SIGN[0], SIGN[1], front + z], rotate: [0, 0, -1.2] });
    const sign = onSign(kit.extrude(card, { depth: 0.006, bevel: 0.0015, segments: 1, rim: 0 }), 0), border = onSign(kit.extrude({ outline: card, holes: [kit.roundCorners(kit.rect(0.242, 0.282), 0.02, { segments: 3 })] }, { depth: 0.006, bevel: 0.0015, segments: 1, rim: 0 }), 0.004);
    const hand = onSign(kit.place(kit.extrude(handOutline(), { depth: 0.007, bevel: 0.0025, segments: 1, rim: 0 }), { at: [-0.006, 0, 0], scale: [1.12, 1.12, 1] }), 0.005), pins = onSign(heads(kit, [[-0.115, 0.135], [0.115, 0.135], [-0.115, -0.135], [0.115, -0.135]], 0.006, 0.006), 0), spacers = [-0.09, 0.09].map((x) => kit.place(block(0.03, 0.2, 0.013, 0.002), { at: [x, SIGN[1], skin - 0.002] }));

    // Bänder und Hebel beidseits. Hinten von der Werkhalle aus gebaut, x läuft dort andersherum.
    const hingeFront = BANDS.flatMap((y): BufferGeometry[] => [cast(kit.place(kit.extrude([[0.505, -0.04], [0.505, 0.04], [0.33, 0.03], [0.3, 0.018], [0.3, -0.018], [0.33, -0.03]], { depth: 0.009, bevel: 0.002, segments: 1, rim: 0 }), { at: [0, y, front - 0.002] })), kit.place(block(0.06, 0.08, 0.03, 0.002), { at: [0.497, y, front] }), kit.place(kit.bevelBox(0.03, 0.08, 0.012, { bevel: 0 }), { at: [0.536, y, 0.039] }), knuckle(kit, SIDE, y, 0.13)]);
    const behind = (g: BufferGeometry, z = rear) => fromHall(kit, g, z), long = BANDS.map((y) => { const w = archHalf(half, y) - 0.03; return cast(kit.place(kit.extrude([[-w, -0.036], [-w, 0.036], [0.24, 0.036], [0.275, 0], [0.24, -0.036]], { depth: 0.011, bevel: 0.002, segments: 1, rim: 0 }), { at: [0, y, 0] }), { wear: 0.75 }); });
    const tread = cast(kit.refine(kit.place(block(0.84, 0.23, 0.007, 0.002), { at: [0, 0.18, 0] }), 0.3), { wear: 0.7, rubbed: ([x, y]) => near(x, 0.05, 0.36) * near(y, 0.2, 0.12) * 0.75 });
    const rivetsBack = kit.merge(heads(kit, BANDS.flatMap((y) => [-0.42, -0.24, -0.06, 0.12, 0.225].map((x): V2 => [x, y])), 0.0105, 0.011), heads(kit, [-0.39, -0.2, 0, 0.2, 0.39].flatMap((x): V2[] => [[x, 0.085], [x, 0.275]]), 0.0065, 0.008), heads(kit, along(0.488, 0.62, 0.3), -0.001, 0.011));
    const lever = (flip: 1 | -1): BufferGeometry[] => { const [x, y] = [flip * LEVER[0], LEVER[1]]; return [kit.place(turned([[0, 0], [0.036, 0], [0.036, 0.006], [0.02, 0.012], [0.017, 0.036], [0, 0.041]], { segments: 12 }), { at: [x, y, 0] }), kit.tube([[x, y, 0.028], [x - flip * 0.004, y - 0.06, 0.032], [x - flip * 0.012, y - 0.13, 0.036]], 0.0085, { bend: 0, radial: 7 }), kit.place(kit.lathe([[0, 0], [0.012, 0.004], [0.0155, 0.03], [0.014, 0.07], [0, 0.094]], { segments: 8, bevel: 0 }), { at: [x - flip * 0.018, y - 0.215, 0.036], rotate: [0, 0, -flip * 3] })]; };

    // Saal: Rahmen aus Winkelstahl vor der Lochplatte, Bogen als Flachstahl. Die Wandbleche der Hülle stehen bis 1,9 cm vor, die Platte 2,5. Rotundenseite wie bei allen Türen.
    const w = 0.685, h = 2.47, i = 0.605, angle = cast(kit.extrude([[-w, 0], [-w, h], [w, h], [w, 0], [i, 0], [i, h - 0.08], [-i, h - 0.08], [-i, 0]], { depth: 0.045, bevel: 0.005, segments: 1, rim: 0 }), { wear: 0.8, tone: -0.1 });
    const hoop = cast(kit.extrude({ outline: [...archLine(0.56, 0, 14), ...archLine(0.488, 0, 14).reverse()] }, { depth: 0.038, bevel: 0.004, segments: 1, rim: 0 }), { wear: 0.8, tone: -0.2 }), wall = kit.paint(archPlate(kit, { hole: 0.52, half: 0.67, top: 2.455, depth: 0.025 }), { tone: -0.3 });
    const frameRivets = heads(kit, [...[-1, 1].flatMap((s) => Array.from({ length: 7 }, (_, k): V2 => [s * 0.645, 0.16 + k * 0.35])), ...[-0.43, -0.215, 0, 0.215, 0.43].map((x): V2 => [x, h - 0.04])], 0.0445, 0.014), inside = kit.paint(kit.paint(lining(kit), { tone: -0.45 }), { dirt: 0.5, where: ([, y]) => near(y, 0, 0.45) });
    const bolt = kit.place(kit.extrude([[0.012, 0.075], [-0.048, -0.012], [-0.004, -0.012], [-0.022, -0.082], [0.047, 0.018], [0.004, 0.018], [0.034, 0.075]], { depth: 0.02, bevel: 0.003, segments: 1, rim: 0 }), { at: [0, MEDALLION[1], MEDALLION[2] - 0.006], scale: [1.35, 1.35, 1] });

    return kit.group(
      // Ohne Schmutz in den Kehlen: `stein` macht daraus Kalkflecken, und `merge` verliert das Zeichen, dass schon bemalt ist
      kit.mesh(kit.paintWear(kit.merge(...rotundaFrame(kit), threshold.stone), { amount: 0.5, dirt: 0 }), "stein"),
      // Guss statt Nietenstahl: Der setzt in den Kehlen des Rahmens so viel Rost an, dass die Fläche orange wird
      kit.mesh(kit.merge(inside, ...[wall, angle, hoop, frameRivets].map((g) => fromHall(kit, g)), ...BANDS.map((y) => pintle(kit, SIDE, y, 0.13))), "gusseisen"),
      kit.mesh(threshold.rail, "messing"), kit.mesh(kit.merge(shield.rim, bolt), "kupfer"), kit.mesh(shield.ground, "gusseisen"), ...signal(kit),
      leafPivot(kit, "tuerblatt", SIDE,
        kit.mesh(plate, "nietenstahl"), kit.mesh(pane, "glas", { castShadow: false }), kit.mesh(hand, "lack-rot"), kit.mesh(border, "kupfer"),
        kit.mesh(kit.merge(edge, lash, rivetsFront, sign, ...spacers, ...hingeFront, ...[...long, tread, rivetsBack].map((g) => behind(g))), "gusseisen"),
        kit.mesh(kit.merge(eyeAt(kit.merge(eye, bolts), skin), eyeAt(kit.merge(eye, bolts), rear, 180), pins, ...lever(1).map((g) => kit.place(g, { at: [0, 0, skin] })), ...lever(-1).map((g) => behind(g))), "messing")),
      ...doorTargets(kit, "hotspot-tuer-maschinenraum", "hotspot-tuer-foyer"),
    );
  },
});
