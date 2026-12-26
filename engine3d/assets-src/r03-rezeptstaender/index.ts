// Notenständer aus Eisen mit dem Rezept von Novitas: gestochen scharf und mitten in den Sätzen drei Lücken. Der Pfeil fürs Rühren
// zeigt nach rechts. Ursprung: Mitte der Standfläche.
import type { BufferGeometry } from "three";
import { cast } from "../kit/fittings.ts";
import { defineAsset } from "../kit/index.ts";
import { scrawl, stroke } from "../kit/scrawl.ts";
import type { V3 } from "../kit/solid.ts";

export default defineAsset({
  id: "r03-rezeptstaender",
  budget: { triangles: 12000, size: [0.33, 1.42, 0.29], tolerance: 0.05 },
  build(kit) {
    kit.ambient({ distance: 0.08, wall: false, ground: true });
    const lean = -14, set = (g: BufferGeometry) => kit.place(g, { at: [0, 1.25, 0.012], rotate: [lean, 0, 0] });
    const legs = [90, 210, 330].map((a) => kit.place(kit.tube([[0, 0.24, 0], [0.04, 0.2, 0], [0.1, 0.05, 0], [0.165, 0.008, 0], [0.182, 0.014, 0]], 0.0085, { radial: 7, bend: 0.05 }), { rotate: [0, a, 0] }));
    const post = kit.lathe([[0, 0.2], [0.018, 0.2], [0.02, 0.225], [0.011, 0.245], [0.0095, 0.66], [0.016, 0.675], [0.016, 0.7], [0.008, 0.712], [0.0075, 1.2], [0, 1.2]], { segments: 14, bevel: 0 }), screw = kit.place(kit.lathe([[0, 0], [0.004, 0], [0.004, 0.02], [0.012, 0.022], [0.012, 0.03], [0, 0.031]], { segments: 10, bevel: 0 }), { at: [0.012, 0.688, 0], rotate: [0, 0, -90] });
    const bars = [set(kit.place(kit.bevelBox(0.27, 0.012, 0.045, { bevel: 0.003, segments: 1, rim: 0 }), { at: [0, -0.166, 0.018] })), ...[-1, 1].map((s) => set(kit.tube([[s * 0.02, -0.16, -0.006], [s * 0.1, 0.0, -0.006], [s * 0.06, 0.13, -0.006], [s * 0.015, 0.16, -0.006], [s * 0.032, 0.178, -0.006]], 0.005, { radial: 6, bend: 0.04 })))];
    const board = set(kit.place(kit.board(0.235, 0.315, 0.007, { bevel: 0.0015, rim: 0, tone: -0.2 }), { at: [0, 0, 0] })), page = set(kit.place(kit.deform(kit.refine(kit.bevelBox(0.21, 0.29, 0.0009, { bevel: 0 }), 0.03), (p) => { p.z += 0.02 * Math.max(0, p.x / 0.21 - p.y / 0.29 - 0.62); }), { at: [0, 0, 0.006] }));
    const at = (g: BufferGeometry, x: number, y: number) => set(kit.place(g, { at: [x, y, 0.0072] })), ink: BufferGeometry[] = [at(kit.text7("REZEPT", { height: 0.02, depth: 0.0008, weight: 0.12 }), 0, 0.106)];
    // Jede dritte Zeile hat in der Mitte ein Loch: Da stand nichts
    for (let i = 0; i < 8; i++) { const y = 0.075 - i * 0.0185; if (i % 3 === 1) { ink.push(...scrawl(kit, `rz${i}`, 0.05, 0.0058).map((g) => at(g, -0.09, y)), ...scrawl(kit, `ry${i}`, 0.045, 0.0058).map((g) => at(g, 0.045, y))); } else ink.push(...scrawl(kit, `rx${i}`, 0.17, 0.0058).map((g) => at(g, -0.09, y))); }
    const arc = Array.from({ length: 15 }, (_, i) => { const a = Math.PI * (1.15 - (1.5 * i) / 14); return [Math.cos(a) * 0.024, Math.sin(a) * 0.024] as const; }), tip = arc[14]!;
    ink.push(at(stroke(kit, arc, 0.0014), 0.0, -0.104), at(stroke(kit, [[tip[0] + 0.013, tip[1] + 0.004], tip, [tip[0] - 0.004, tip[1] + 0.014]], 0.0014), 0.0, -0.104));
    const seal = set(kit.place(kit.lathe([[0, 0], [0.015, 0], [0.0155, 0.002], [0.011, 0.0035], [0.009, 0.0025], [0, 0.0025]], { segments: 20, bevel: 0 }), { at: [0.075, -0.115, 0.0065], rotate: [90, 0, 0] })), clips = [-0.07, 0.07].map((x): V3 => [x, 0.148, 0.008]);
    return kit.group(
      kit.part("r03-staender", kit.mesh(kit.merge([...legs, post, ...bars].map((g) => cast(kit.paint(g, { tone: -0.3 }), { wear: 0.5 }))), "gusseisen"), kit.mesh(kit.merge([screw, ...clips.map((p) => set(kit.place(kit.bevelBox(0.012, 0.028, 0.004, { bevel: 0.001, segments: 1, rim: 0 }), { at: p })))].map((g) => cast(g, { wear: 0.6 }))), "messing"), kit.mesh(board, "holz-dunkel"),
        kit.mesh(kit.paint(page, { tone: 0.85 }), "papier"), kit.pivot("rezept-schrift", [0, 0, 0], kit.mesh(kit.merge(ink), "tafel", { castShadow: false })), kit.mesh(seal, "wachs")),
      kit.hotspot("hotspot-rezept", kit.place(kit.bevelBox(0.25, 0.34, 0.07, { bevel: 0 }), { at: [0, 1.25, 0.012] })),
    );
  },
});
