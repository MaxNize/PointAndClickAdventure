// Tür zur Werkstatt. Rotunde: Bohlen mit Eisenbändern, Zahnrad als Türrosette, Ring. Werkstatt: Quer- und
// Strebehölzer, Riegel, Ölflecken, ein Bogen aus Ziegeln. Gemeinsames: kit/doorway.ts.
import { BufferAttribute, type BufferGeometry } from "three";
import { defineAsset } from "../kit/index.ts";
import { studs } from "../kit/fittings.ts";
import type { Kit } from "../kit/types.ts";
import type { V2, V3 } from "../kit/solid.ts";
import { archHalf, archPlate, block, DOORWAY, doorTargets, edges, fromHall, knuckle, lamp, leafPivot, LEAF, lining, medallion, MEDALLION, near, own, pintle, rotundaFrame, sill } from "../kit/doorway.ts";

/** Sparsames Zahnrad: Umriss mit Trapezzähnen und Nabenloch, Rücken bei z = 0. */
const cogwheel = (kit: Kit, r: number, teeth: number, depth: number, bore: number): BufferGeometry => {
  const step = (2 * Math.PI) / teeth, at = (a: number, q: number): V2 => [q * Math.cos(a), q * Math.sin(a)];
  return kit.extrude({ outline: Array.from({ length: teeth }, (_, i) => [at((i - 0.3) * step, r * 0.79), at((i - 0.17) * step, r), at((i + 0.17) * step, r), at((i + 0.3) * step, r * 0.79)]).flat(), holes: [kit.circle(bore, 12)] }, { depth, bevel: 0.002, segments: 1, rim: 0 });
};
/** Legt die UV ganz in das Innere eines Steins von `ziegel` (25 × 8,3 cm), sonst liefen Fugen quer über den Keilstein. */
const inOneBrick = (g: BufferGeometry, w: number, h: number, row: number): BufferGeometry => {
  const p = g.attributes.position, uv = new Float32Array(p.count * 2), long = w >= h;
  // Nur gerade Reihen, dort beginnt ein Stein bei 0 bis 12 % seiner Länge: 16 bis 84 % liegen sicher innen
  for (let i = 0; i < p.count; i++) { const [a, b] = [p.getX(i) / w, p.getY(i) / h]; uv.set([(1.44 + 0.55 * (long ? a : b)) * 0.25, (2 * row + 0.5 + 0.5 * (long ? b : a)) * 0.083], i * 2); }
  g.setAttribute("uv", new BufferAttribute(uv, 2)); g.userData.uv = "wall";
  return g;
};
const SIDE = 1, BANDS = [0.42, 1.62], PLANKS = [-0.524, -0.352, -0.168, 0.006, 0.19, 0.36, 0.524];

export default defineAsset({
  id: "tuer-werkstatt",
  budget: { triangles: 11000, size: [1.44, 3.13, 0.75], tolerance: 0.12 },
  build(kit) {
    kit.ambient({ distance: 0.3, growth: 0.05, detail: 0.2, wall: false });
    const { front, back, bottom } = LEAF, { spring } = DOORWAY, threshold = sill(kit), shield = medallion(kit);

    // Bohlen: jede einzeln, oben dem Bogen nach, 3 mm Fuge, kaum merklich versetzt
    const planks = PLANKS.slice(1).map((right, i) => {
      const [a, b] = [PLANKS[i]! + 0.0015, right - 0.0015], top = (x: number) => spring + Math.sqrt(Math.max(0, LEAF.half ** 2 - x * x)), shift = [0, -0.002, 0.001, -0.001, 0.0015, -0.0015][i]!;
      const outline: V2[] = [[a, bottom + (i % 3) * 0.002], [b, bottom + ((i + 1) % 3) * 0.002], ...[1, 0.75, 0.5, 0.25, 0].map((k): V2 => { const x = a + (b - a) * k; return [x, top(x)]; })];
      const g = kit.uv(kit.refine(kit.place(kit.extrude(outline, { depth: front - back - 0.004, bevel: 0.005, segments: 1, rim: 0 }), { at: [0, 0, back + 0.002 + shift] }), 0.8), "grain", { along: "y", offset: [i * 1.7, i * 0.31] });
      kit.paint(g, { tone: [-0.45, -0.25, -0.52, -0.32, -0.4, -0.22][i]! });
      kit.paint(g, { dirt: 0.75, where: ([x, y, z]) => Math.max(near(y, 0, 0.35), z < -0.01 ? Math.max(0, 1 - Math.hypot(x - 0.3, (y - 1.05) * 0.7) / 0.3) : 0) });
      return edges(kit, g, 0.75);
    });

    // Vorn: zwei Langbänder, die sich zum Ende verjüngen, Zahnrad als Rosette, Türring
    const strap = (y: number): BufferGeometry[] => {
      const shape: V2[] = [[-0.5, -0.034], [0.1, -0.028], [0.26, -0.018], [0.3, -0.034], [0.345, -0.03], [0.375, 0], [0.345, 0.03], [0.3, 0.034], [0.26, 0.018], [0.1, 0.028], [-0.5, 0.034]];
      return [kit.place(kit.extrude(shape, { depth: 0.009, bevel: 0.0025, segments: 1, rim: 0 }), { at: [0, y, front - 0.001] }), kit.place(block(0.06, 0.07, 0.03, 0.002), { at: [-0.497, y, front] }), kit.place(kit.bevelBox(0.03, 0.07, 0.012, { bevel: 0 }), { at: [-0.536, y, 0.039] }), knuckle(kit, SIDE, y)];
    };
    const face = front + 0.008, nails = BANDS.flatMap((y) => [-0.44, -0.27, -0.08, 0.1, 0.33].map((x): [V3, V3] => [[x, y, face], [0, 0, 1]])), loose = [0.92, 2.02].flatMap((y) => PLANKS.slice(1).map((r, i): [V3, V3] => [[(r + PLANKS[i]!) / 2, y, front], [0, 0, 1]])).filter(([[x, y]]) => archHalf(LEAF.half, y) - Math.abs(x) > 0.05);
    const lock: V3 = [0.4, 1.08, front], rosette = kit.place(cogwheel(kit, 0.076, 14, 0.012, 0.018), { at: [lock[0], lock[1], front - 0.001] });
    const boss = kit.place(kit.lathe([[0, 0], [0.03, 0], [0.028, 0.012], [0.016, 0.022], [0, 0.025]], { segments: 16, bevel: 0 }), { at: [lock[0], lock[1], front + 0.011], rotate: [90, 0, 0] });
    const ring = kit.tube(kit.circle(0.052, 20).map(([x, y]): V3 => [lock[0] + x, lock[1] - 0.052 + y, front + 0.036]), 0.0065, { closed: true, radial: 7 });

    // Hinten: Querhölzer, Strebe, Riegel aus Stahl. Von der Werkstatt aus gebaut, x läuft dort andersherum.
    const wood = (length: number, x: number, y: number, turn: number, tone: number) => kit.paint(kit.place(kit.uv(kit.refine(block(length, 0.13, 0.027, 0.006), 0.5), "grain", { along: "x", offset: [length * 3, tone] }), { at: [x, y, -0.002], rotate: [0, 0, turn] }), { tone });
    const reach = 0.84, rise = BANDS[1]! - BANDS[0]! - 0.13, brace = [wood(0.94, 0, BANDS[0]!, 0, 0.1), wood(0.94, 0, BANDS[1]!, 0, -0.08), wood(Math.hypot(reach - 0.13, rise - 0.05), 0, (BANDS[0]! + BANDS[1]!) / 2, (-Math.atan2(rise - 0.05, reach - 0.13) * 180) / Math.PI, 0.02)];
    const pegs = BANDS.flatMap((y) => [-0.42, -0.25, -0.08, 0.1, 0.27, 0.42].map((x): [V3, V3] => [[x, y + (x > 0 ? 0.025 : -0.025), 0.025], [0, 0, 1]]));
    const bolt = kit.place(block(0.3, 0.03, 0.024, 0.003), { at: [-0.31, 1.08, 0] }), knob = kit.place(kit.lathe([[0, 0], [0.008, 0], [0.008, 0.02], [0.016, 0.028], [0.016, 0.036], [0, 0.044]], { segments: 12, bevel: 0 }), { at: [-0.25, 1.08, 0.02], rotate: [90, 0, 0] });
    const guides = [-0.41, -0.2].map((x) => kit.place(block(0.028, 0.075, 0.03, 0.004), { at: [x, 1.08, 0] })), behind = (g: BufferGeometry) => fromHall(kit, g, back);

    // Ziegelbogen zur Werkstatt: Steine stehen auf der Rückplatte vor, jeder etwas anders
    const random = kit.rng("ziegelbogen"), brick = (w: number, h: number) => { const g = block(w, h, 0.028 + random() * 0.008, 0.007); return own(kit.paint(inOneBrick(g, w, h, Math.floor(random() * 40)), { tone: -0.75 + (random() - 0.5) * 0.35, dirt: 0.25 })); };
    const n = 19, bricks = [
      ...Array.from({ length: n }, (_, i) => { const t = (Math.PI * (i + 0.5)) / n, r = 0.605, key = i === (n - 1) / 2; return kit.place(brick((Math.PI * r) / n - 0.012 + (key ? 0.008 : 0), key ? 0.23 : 0.168), { at: [r * Math.cos(t), DOORWAY.spring + (r + (key ? 0.02 : 0)) * Math.sin(t), key ? 0.022 : 0.012], rotate: [0, 0, (t * 180) / Math.PI - 90] }); }),
      ...[-1, 1].flatMap((s) => Array.from({ length: 12 }, (_, i) => kit.place(brick(i % 2 ? 0.168 : 0.15, 0.138), { at: [s * (0.521 + (i % 2 ? 0.084 : 0.075)), 0.075 + i * 0.1475, 0.012] }))),
    ].map((g) => fromHall(kit, own(g)));
    const backing = own(kit.paint(kit.uv(fromHall(kit, archPlate(kit, { hole: 0.5, half: 0.7, top: 2.44, depth: 0.018 })), "wall"), { tone: -0.85, dirt: 0.35 })), inside = own(kit.paint(kit.paint(kit.uv(lining(kit), "wall"), { tone: -0.7, dirt: 0.2 }), { dirt: 0.6, tone: -0.9, where: ([, y]) => near(y, 0, 0.5) }));

    const cog = kit.place(cogwheel(kit, 0.098, 9, 0.022, 0.032), { at: [0, MEDALLION[1], MEDALLION[2] - 0.006] });
    return kit.group(
      // Ohne Schmutz in den Kehlen: `stein` macht daraus Kalkflecken, und `merge` verliert das Zeichen, dass schon bemalt ist
      kit.mesh(kit.paintWear(kit.merge(...rotundaFrame(kit), threshold.stone), { amount: 0.5, dirt: 0 }), "stein"),
      // Als `pivot:`, sonst verdecken die Steine die Punkte der Platte dahinter und machen schwarze Flecken
      kit.mesh(own(kit.merge(backing, inside)), "ziegel"), kit.pivot("ziegelbogen", [0, 0, 0], kit.mesh(own(kit.merge(bricks)), "ziegel")),
      kit.mesh(threshold.rail, "messing"), kit.mesh(shield.rim, "kupfer"), kit.mesh(shield.ground, "gusseisen"), kit.mesh(cog, "kupfer"),
      kit.mesh(kit.merge(...BANDS.map((y) => pintle(kit, SIDE, y))), "gusseisen"),
      ...lamp(kit, "tuer-werkstatt"),
      leafPivot(kit, "tuerblatt", SIDE,
        kit.mesh(own(kit.merge(planks)), "holz"), kit.mesh(kit.merge(brace.map(behind)), "holz-dunkel"),
        kit.mesh(kit.merge(...BANDS.flatMap(strap), studs([...nails, ...loose], 0.012), behind(kit.merge(studs(pegs, 0.009), ...guides))), "gusseisen"),
        kit.mesh(kit.merge(rosette, boss, ring, behind(knob)), "messing"), kit.mesh(behind(bolt), "stahl-blank")),
      ...doorTargets(kit, "hotspot-tuer-werkstatt", "hotspot-tuer-foyer"),
    );
  },
});
