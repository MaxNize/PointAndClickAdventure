// Reginas Bett: dasselbe Gestell wie Vitas, aber sie wohnt hier schon. Gemacht, mit Steppdecke und eigenen Kissen, und voller
// Dinge: das Buch, in dem sie gerade liest, Briefe von zu Hause, der Schal über dem Fußhaupt, Hausschuhe davor.
// Ursprung: Mitte der Standfläche, das Kopfende steht bei −X, die Wand bei −Z.
import type { BufferGeometry } from "three";
import { pillow } from "../bett-links/bedding.ts";
import { bedstead } from "../bett-links/frame.ts";
import { defineAsset } from "../kit/index.ts";
import { walnut } from "../kit/joinery.ts";
import type { V3 } from "../kit/solid.ts";
import { binding, buttons, folded, quilt, scarf, seam, seat, TOP } from "./quilt.ts";
import { feather, letters, openBook, slipper } from "./things.ts";

const own = (g: BufferGeometry) => { g.userData.painted = true; return g; };

export default defineAsset({
  id: "bett-rechts",
  budget: { triangles: 165000, size: [1.76, 1.0, 1.1], tolerance: 0.12 },
  build(kit) {
    // Ohne Wand: Das Kit setzt sie bei z = 0, also mitten ins Möbel, und färbt alles dahinter schwarz. Sie steht 0,5 m hinter dem Ursprung.
    kit.ambient({ distance: 0.3, growth: 0.05, detail: 0.15, ground: true, wall: false });
    const at: V3 = [0, 0, 0], linen = (g: BufferGeometry, tone = -0.2) => kit.paint(g, { tone, dirt: 1 }), stripe = (y: number) => (Math.abs(((y * 14) % 1) - 0.5) < 0.16 ? 1 : 0);
    const wood = bedstead(kit).map((g) => walnut(kit, kit.place(g, { rotate: [0, 180, 0] }), 0.12));
    const slab = kit.place(kit.refine(kit.bevelBox(1.58, 0.17, 0.84, { bevel: 0.035, segments: 4 }), 0.12), { at: [0, TOP - 0.093, 0] });
    const mattress = kit.paint(kit.deform(slab, (p) => { if (p.y > TOP - 0.093) p.y -= seat(p.x, p.z); }), { tone: -0.3, dirt: 0.85 });
    // Zwei Kissen: eins lehnt am Haupt, davor ein kleines aus Samt
    const lean = kit.place(pillow(kit, [0, 0, 0], 0), { at: [-0.7, TOP + 0.17, -0.02], rotate: [0, 0, 66], scale: 0.86 }), flat = pillow(kit, [-0.5, TOP + 0.07, 0], -3);
    const cushion = kit.place(pillow(kit, [0, 0, 0], 0), { at: [-0.56, TOP + 0.235, 0.07], rotate: [0, -12, 56], scale: 0.5 });
    const shawl = kit.paint(kit.paint(scarf(kit, 0.82, 0.71, 0.12), { tone: 0.2 }), { tone: -0.9, where: ([, y]) => stripe(y) });
    const velvet = [...binding(kit, -0.3, 0.77), ...folded(kit, [0.6, TOP + 0.024, -0.03], 0.24, 0.7)].map((g) => kit.paint(g, { tone: -0.35 }));
    const book = openBook(kit, { at: [0.2, TOP + 0.024, 0.09], turn: 16 }), mail = letters(kit, { at: [0.0, TOP + 0.028, -0.17], turn: -24 });
    const shoes = [...slipper(kit, { at: [0.3, 0, 0.6], turn: 12 }, 1), ...slipper(kit, { at: [0.42, 0, 0.57], turn: -9 }, -1)];
    return kit.group(
      kit.mesh(kit.merge(wood), "holz-dunkel"),
      kit.mesh(own(kit.merge(mattress)), "stein"),
      // Eigene Knoten: Was aufeinander liegt, würde sich sonst schwarz verdecken.
      kit.pivot("steppdecke", at, kit.mesh(own(kit.merge(kit.paint(linen(quilt(kit, -0.3, 0.77), 0.1), { tone: -0.45, dirt: 0.8, where: seam }), linen(kit.merge(buttons(kit, -0.3, 0.77)), 0.35))), "stein"), kit.mesh(own(kit.merge(...velvet, kit.paint(cushion, { tone: 0.1 }), shawl)), "samt")),
      kit.pivot("kissen", at, kit.mesh(own(linen(kit.merge(lean, flat))), "stein")),
      kit.pivot("sachen", at,
        kit.mesh(own(kit.merge(book.cover, ...shoes)), "leder"),
        kit.mesh(own(kit.merge(book.paper, mail.paper, feather(kit, { at: [0.215, TOP + 0.043, 0.16], turn: -28 }))), "papier"),
        kit.mesh(mail.ribbon, "samt", { castShadow: false }), kit.mesh(book.ink, "tafel", { castShadow: false }),
      ),
    );
  },
});
