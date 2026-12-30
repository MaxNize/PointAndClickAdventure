// Offene Kiste auf Reginas Bett (Kapitel 2): zwei Stapel gefalteter Hemden, darauf ein Paar Handschuhe und Schreibfedern, wie im Satz dazu. Der
// Deckel lehnt dahinter an der Wand. Ursprung: Mitte der Standfläche.
import type { BufferGeometry } from "three";
import { feather } from "../bett-rechts/things.ts";
import { defineAsset } from "../kit/index.ts";
import { box, leatherGlove, lid, shirt } from "./form.ts";

const LEFT = -0.118, RIGHT = 0.112;
/** Je Stapel von unten nach oben: Höhe, Drehung, Helligkeit. Unten füllt ein Tuch die Kiste, darunter läge das Notizbuch. */
const SHIRTS = [[LEFT, 0.105, 2, -0.35], [LEFT, 0.143, -3, 0.35], [LEFT, 0.181, 1.5, 0.05], [RIGHT, 0.112, -2, 0.2], [RIGHT, 0.15, 3, -0.25]] as const;

/** Die gefaltete Samtdecke am Fußende bleibt frei. Der Klickkörper steht weiter in der Mitte. */
const ASIDE = [0.035, 0, 0.035] as const;

export default defineAsset({
  id: "zimmer-kiste",
  budget: { triangles: 46000, size: [0.54, 0.37, 0.52], tolerance: 0.05 },
  build(kit) {
    kit.ambient({ distance: 0.1, growth: 0, ground: false, wall: false });
    const { wood, nails, rope } = box(kit), own = (g: BufferGeometry) => { g.userData.painted = true; return g; };
    const shirts = SHIRTS.map(([x, y, turn, tone], i) => shirt(kit, { at: [x, y, 0.006], wide: 0.205, deep: 0.27, turn, tone, hidden: SHIRTS[i + 1]?.[0] === x }));
    const cloth = own(kit.paint(kit.place(kit.refine(kit.bevelBox(0.44, 0.07, 0.3, { bevel: 0.02, segments: 3 }), 0.04), { at: [0, 0.075, 0] }), { tone: -0.7, dirt: 1 }));
    const pair = [kit.place(leatherGlove(kit, 1), { at: [RIGHT + 0.012, 0.189, 0.012], rotate: [0, 24, 0] }), kit.place(leatherGlove(kit, -1), { at: [RIGHT - 0.008, 0.204, 0.004], rotate: [3, -9, 0] })].map((g) => kit.paint(g, { tone: 0.55, dirt: 0.25 }));
    const quills = [{ at: [LEFT + 0.03, 0.222, 0.1], turn: 24 }, { at: [LEFT + 0.055, 0.224, 0.085], turn: 9 }, { at: [LEFT + 0.012, 0.223, 0.108], turn: 41 }].map(({ at: [x, y, z], turn }) => feather(kit, { at: [x!, y!, z!], turn }));
    return kit.group(
      kit.part("zimmer-kiste", kit.pivot("kiste", ASIDE,
        kit.mesh(kit.merge(wood, kit.place(lid(kit), { at: [0.03, 0.185, -0.265], rotate: [72, 0, 2] })), "holz"), kit.mesh(nails, "nietenstahl"), kit.mesh(rope, "papier"),
        // Eigener Knoten: Was aufeinander liegt, würde sich sonst schwarz verdecken.
        kit.pivot("hemden", [0, 0, 0], kit.mesh(own(kit.merge(cloth, ...shirts.map((s) => s.linen))), "stein"), kit.mesh(kit.merge(...shirts.flatMap((s) => s.buttons)), "papier", { castShadow: false })),
        kit.pivot("kleinkram", [0, 0, 0], kit.mesh(own(kit.merge(...pair)), "leder"), kit.mesh(own(kit.merge(...quills)), "papier")))),
      kit.hotspot("hotspot-kiste", kit.place(kit.bevelBox(0.6, 0.4, 0.46, { bevel: 0 }), { at: [0, 0.15, 0] })),
    );
  },
});
