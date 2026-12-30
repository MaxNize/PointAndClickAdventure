// Stille Tischgesellschaft im Salon der Gründerfamilie (FA-E-32): vier sitzende Umrisse in vornehmer dunkler Kleidung, eine Haltung, vier
// Größen. Ohne Skelett und ohne leuchtende Augen, die Gesichter liegen im Schatten. Der Leuchter steht hinter ihnen und säumt Scheitel, Kragen
// und Schultern. Ursprung: Boden unter der zweiten Figur, Blick nach +Z zur Tafel. Die Stühle gehören zu `anwesen-stuehle`.
import type { BufferGeometry } from "three";
import { defineAsset } from "../kit/index.ts";
import type { V3 } from "../kit/solid.ts";
import { finer } from "../kit/finer.ts";
import type { Kit } from "../kit/types.ts";
import { coat, hands, heights } from "./body.ts";
import { costume } from "./costume.ts";
import { combed } from "./hair.ts";
import { faceMesh, SIZE } from "./head.ts";

/** Platz neben der zweiten Figur und Höhe des Scheitels über dem Boden */
export const GUESTS = [{ x: -1.45, top: 1.35 }, { x: 0, top: 1.27 }, { x: 1.45, top: 1.32 }, { x: 2.9, top: 1.22 }] as const;
/** Die Köpfe sind leicht gesenkt (Grad) */
const NOD = 4;
/** Glatt gemalt, ohne die blanken Kanten, die das Kit sonst von selbst setzt */
const plain = (kit: Kit, list: BufferGeometry[], tone: number): BufferGeometry => { const g = kit.paint(kit.merge(list), { tone, wear: 0 }); g.userData.painted = true; return g; };

const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };

export default defineAsset({
  id: "anwesen-familie",
  budget: { triangles: 56000, size: [4.85, 1.35, 0.62], tolerance: 0.08 },
  build(kit) {
    kit.ambient({ distance: 0.06, growth: 0, dirt: 0, wall: false, ground: false });
    const head = { skin: faceMesh(kit, 3500), hair: kit.place(combed(kit, { strands: 54, rows: 13, knot: [26, 10] }), { scale: SIZE }) }, pair = hands(kit, 850), skin: BufferGeometry[] = [], hair: BufferGeometry[] = [], cloth: BufferGeometry[] = [], linen: BufferGeometry[] = [], silver: BufferGeometry[] = [];
    for (const { x, top } of GUESTS) {
      const up: V3 = [x, heights(top).ears, 0], seat = (g: BufferGeometry) => kit.place(g, { at: [x, 0, 0] }), nod = (g: BufferGeometry) => kit.place(g, { at: up, rotate: [NOD, 0, 0] }), worn = costume(kit, top);
      skin.push(nod(head.skin), seat(pair)); hair.push(nod(head.hair));
      cloth.push(seat(coat(kit, top, 4000)), seat(worn.cloth)); linen.push(...worn.linen.map(seat)); silver.push(...worn.silver.map(seat));
    }
    const target = kit.merge(GUESTS.map(({ x, top }) => kit.place(kit.bevelBox(0.46, top - 0.46, 0.3, { bevel: 0 }), { at: [x, (top + 0.46) / 2, 0.02] })));
    return kit.group(
      // Alles stumpf und fast schwarz: Nur die Kante zum Licht zeichnet. `figur` nähme das Licht der Spielfiguren an und stünde grau da.
      // Viel feineres Korn, sonst wirken Tuch und Haut aus der Nähe wie Lehm. Das Haar nimmt die Fasern von dunklem Holz: Sie laufen mit jeder Strähne.
      finer(kit, "kleidung", 9, kit.mesh(kit.merge(plain(kit, cloth, -0.85), plain(kit, skin, 0.5)), "gummi")), kit.mesh(own(kit.merge(hair)), "holz-dunkel"),
      kit.mesh(kit.paint(kit.merge(linen), { tone: -0.3 }), "eisen-matt"), kit.mesh(kit.merge(silver), "stahl-blank"), kit.hotspot("hotspot-familie", target),
    );
  },
});
