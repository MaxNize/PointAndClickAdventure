// Gegenstand „Krankenakte“ (K2-R03): Mappe aus Pappe wie die auf dem Schreibtisch im Krankenflügel, mit Leinenband und Nummernschild. Vorn klebt
// das Blatt mit den wenigen Sätzen aus item.json. Am Rand sitzt ein klebriger Rest. Sie steht, Deckel nach +Z, Rücken nach −X. Ursprung unten in der Mitte.
import type { BufferGeometry } from "three";
import { finer } from "../kit/finer.ts";
import { defineAsset } from "../kit/index.ts";
import { paper, pen } from "../kit/paper.ts";
import { scrawl } from "../kit/scrawl.ts";
import { capitals } from "../kit/signs.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";

export const BED = "3", NOTES = ["Isst. Schläft.", "Betet jede Woche,", "hat nie gefehlt."] as const;
const WIDE = 0.205, HIGH = 0.29, HALF = WIDE / 2, DEEP = 0.016, FRONT = DEEP / 2, LID = FRONT + 0.0004;
const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };

/** Deckel mit weichen Ecken, die offene obere Ecke steht ab */
function cover(kit: Kit, side: 1 | -1, tone: number): BufferGeometry {
  const flat = kit.refine(kit.extrude(kit.roundCorners([[-HALF, 0], [HALF, 0], [HALF, HIGH], [-HALF, HIGH]], 0.009, { segments: 4 }), { depth: 0.0024, bevel: 0.0007, segments: 1, rim: 0 }), 0.016);
  const g = kit.deform(kit.place(flat, { at: [0, 0, side > 0 ? FRONT - 0.0024 : -FRONT] }), (p) => { p.z += side * 0.02 * Math.max(0, p.x / WIDE + Math.abs(p.y / HIGH - 0.5) - 0.62) ** 1.4; });
  return own(kit.paint(kit.paintWear(kit.paint(g, { tone }), { amount: 0.7, dirt: 0.3, radius: 0.007 }), { tone: tone - 0.4, dirt: 0.7, where: ([x, y]) => 0.6 * Math.max(0, kit.noise(x * 26, y * 26, side + 5) - 0.55) * 2 }));
}
/** Zäher Rest vom Lack: Wulst am unteren Rand mit Nasen, dazu flache Tropfen */
function residue(kit: Kit): BufferGeometry[] {
  const random = kit.rng("lackrest"), drop = (x: number, y: number, r: number) => kit.place(kit.lathe([[0, 0], [r, 0], [r * 0.85, 0.0009], [0, 0.0013]], { segments: 18, bevel: 0, crease: 70 }), { at: [x, y, LID - 0.0002], rotate: [90, 0, 0], scale: [1.25, 1, 0.9] });
  const runs = Array.from({ length: 6 }, (_, i) => { const x = 0.02 + i * 0.0135 + random() * 0.004, long = 0.008 + random() * 0.02; return kit.tube([[x, 0.004 + long, LID], [x + 0.001, 0.004 + long / 2, LID + 0.0004], [x, 0.003, LID]] as V3[], 0.0014, { radial: 6, bend: 0, taper: (t) => 0.5 + 0.8 * t }); });
  return [...runs, drop(0.07, 0.038, 0.006), drop(0.086, 0.052, 0.0035), drop(0.047, 0.034, 0.0028)];
}

export default defineAsset({
  id: "krankenakte",
  budget: { triangles: 26000, size: [0.215, 0.29, 0.032], tolerance: 0.012 },
  build(kit) {
    kit.ambient({ distance: 0.02, dirt: 0, ground: false, wall: false });
    const random = kit.rng("mappe"), layers = Array.from({ length: 4 }, (_, i) => own(kit.paint(kit.place(kit.bevelBox(WIDE - 0.012, HIGH - 0.014, 0.0021, { bevel: 0 }), { at: [0.004 + random() * 0.004, HIGH / 2 + random() * 0.003, -FRONT + 0.0042 + i * 0.0026], rotate: [0, 0, (random() - 0.5) * 1.6] }), { tone: 0.5 + 0.25 * random(), dirt: 0.15 })));
    const arc: V2[] = Array.from({ length: 9 }, (_, i) => { const a = Math.PI / 2 + (Math.PI * i) / 8; return [Math.cos(a) * 0.0055, Math.sin(a) * FRONT]; });
    const spine = own(kit.paint(kit.place(kit.extrude(arc, { depth: HIGH - 0.003, bevel: 0, rim: 0 }), { at: [-HALF + 0.002, HIGH - 0.0015, 0], rotate: [90, 0, 0] }), { tone: -0.35, dirt: 0.35 }));
    const strap = 0.0066, y = 0.062, band = own(kit.paint(kit.tube([[-HALF - 0.006, y, 0], [-HALF - 0.002, y, LID + 0.0012], [HALF + 0.001, y, LID + 0.0016], [HALF + 0.0028, y, -FRONT - 0.0008], [-HALF, y, -FRONT - 0.0014]] as V3[], 0.001, { closed: true, bend: 0.003, profile: [[-0.0006, -strap], [0.0006, -strap], [0.0006, strap], [-0.0006, strap]], normal: [0, 1, 0] }), { tone: 0.5, dirt: 0.8 }));
    const glued = (g: BufferGeometry, at: V3, turn: number) => own(kit.place(g, { at, rotate: [0, 0, turn] }));
    const tag = paper(kit, { wide: 0.082, high: 0.066, seed: "schild", tone: 0.95, worn: 0.5, step: 0.006 }), note = paper(kit, { wide: 0.172, high: 0.098, seed: "eintrag", tone: 0.8, worn: 0.6, step: 0.006, torn: { bottom: 0.004 }, folds: { x: [[0.03, 0.0012]] } });
    const tagAt: V3 = [0.004, 0.196, LID], noteAt: V3 = [0.003, 0.082, LID], text = pen(kit, NOTES, [-0.073, 0.073], { size: 0.0088, seed: "akte", wide: 0.00085, hand: 0.05, line: 0.0265 });
    const old = [0.11, 0.07].flatMap((wide, i) => scrawl(kit, `alt-${i}`, wide, 0.008).map((g) => kit.place(kit.place(g, { at: [-0.06, 0.22 - i * 0.024, 0], scale: [1, 1, 0.2] }), { at: [0, 0, -FRONT - 0.0004], rotate: [0, 180, 0] })));
    const sticky = kit.mesh(own(kit.paint(kit.merge(...residue(kit)), { tone: 0.2, dirt: 0.2 })), "glas-alt", { castShadow: false });
    return kit.group(
      kit.mesh(own(kit.merge(cover(kit, -1, -0.12), cover(kit, 1, 0.03), spine)), "pappe"), kit.mesh(own(kit.merge(...layers)), "papier"), kit.mesh(band, "stein"),
      finer(kit, "blatt", 2.4, kit.mesh(own(kit.merge(glued(tag.page, tagAt, 1.4), glued(note.page, noteAt, -0.8))), "papier")),
      kit.pivot("schrift", [0, 0, 0], kit.mesh(kit.merge(glued(tag.lay([kit.place(capitals(kit, { text: BED, at: [0, 0.0125], size: 0.042 }, 0.0003), {})]), tagAt, 1.4), glued(note.lay([text]), noteAt, -0.8), ...old), "tafel", { castShadow: false }), sticky),
    );
  },
});
