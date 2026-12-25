// Körper der Zinnfigur: alles gerade. Achteckiger Fuß, Gewand in Messerfalten, abgetreppter Schultermantel, vor der Brust
// ein geschlossenes Buch mit dem Zeichen des Zinns. Der Hals sitzt in einer achteckigen Fassung.
import type { BufferGeometry } from "three";
import type { Kit, V2, V3 } from "../kit/index.ts";
import { FIT, NECK, sign, smooth, type Piece } from "../kupferfigur/aufbau.ts";
import { prism, slab, TIN } from "./prisma.ts";

/**
 * Zinn hat kein eigenes Material. Matte Flächen bleiben bei jedem Licht kühl und grau, polierte Leisten fangen die Lampen
 * ein. Alles poliert spiegelte den warmen Saal und sähe dort aus wie Kupfer.
 */
export const PEWTER = "eisen-matt", POLISHED = "stahl-blank";
const BOOK = { at: [0, 0.372, 0.186] as V3, lean: -14, size: [0.158, 0.196, 0.046] as V3 };
const PLEATS = { count: 3, depth: (y: number) => 0.024 * (1 - smooth(0.08, 0.34, y)) + 0.005 };

const robe = (kit: Kit): BufferGeometry[] => [
  prism(kit, [[0.206, 0.045], [0.118, 0.345]], { pleats: PLEATS, step: 0.05 }),
  prism(kit, [[0.12, 0.33], [0.152, 0.47]], { step: 0.05 }),
  // Schultermantel in drei Stufen, matt: poliert blendet er im Licht des Saalstrahlers
  prism(kit, [[0.186, 0.44], [0.186, 0.456], [0.152, 0.49]]),
  prism(kit, [[0.16, 0.482], [0.16, 0.496], [0.126, 0.526]]),
  prism(kit, [[0.13, 0.518], [0.13, 0.53], [0.094, 0.558]]),
];
const belt = (kit: Kit): BufferGeometry => prism(kit, [[0.129, 0.318], [0.13, 0.35]], { bevel: 0.004 });

/** Fassung für den Hals: Achteck mit Loch, darin sitzt die Platte des Kopfs. Ohne Randstreifen, der wäre breiter als die Wand und deckte das Loch zu. */
function socket(kit: Kit): BufferGeometry {
  const corners = (r: number): V2[] => Array.from({ length: 8 }, (_, i): V2 => { const a = ((i + 0.5) * Math.PI) / 4, k = r / Math.cos(Math.PI / 8); return [Math.sin(a) * k, Math.cos(a) * k]; });
  const ring = kit.extrude({ outline: corners(0.094), holes: [corners(FIT.zinn.hole)] }, { depth: 0.066, bevel: 0.003, rim: 0 });
  const floor = kit.lathe([[0, 0], [0.081, 0], [0.081, 0.003], [0, 0.003]], { segments: 24, bevel: 0 });
  return kit.merge(kit.place(kit.paint(kit.paintWear(ring, { amount: 1 }), { wear: TIN.wear }), { rotate: [-90, 0, 0], at: [0, NECK - 0.054, 0] }), kit.place(kit.paint(floor, { wear: 0, dirt: 1, tone: -1 }), { at: [0, NECK - 0.04, 0] }));
}

const arms = (kit: Kit): BufferGeometry[] => [-1, 1].flatMap((s) => [
  slab(kit, [0.068, 0.17, 0.09], [s * 0.16, 0.42, 0.012], [-14, 0, s * 9]),
  slab(kit, [0.076, 0.08, 0.17], [s * 0.138, 0.342, 0.092], [0, -s * 24, 0]),
  slab(kit, [0.09, 0.094, 0.026], [s * 0.106, 0.342, 0.164], [0, -s * 24, 0]),
  slab(kit, [0.05, 0.044, 0.046], [s * 0.084, 0.34, 0.186], [0, -s * 24, 0]),
]);

/** Buch mit zwei Deckeln, eingezogenem Schnitt, Eckbeschlägen und dem Zeichen auf dem vorderen Deckel. */
function book(kit: Kit): Piece[] {
  const [w, h, d] = BOOK.size, front = d / 2, polish = { wear: 1, tone: 0.5 };
  const pages = kit.paint(kit.bevelBox(w - 0.016, h - 0.016, d - 0.012, { bevel: 0.001, rim: 0 }), { wear: 0, dirt: 0.9, tone: -0.7 });
  const corners = [0, 90, 180, 270].map((turn, i) => {
    const x = i === 0 || i === 3 ? -1 : 1, y = i < 2 ? -1 : 1;
    return kit.place(kit.paint(kit.extrude([[0, 0], [0.038, 0], [0, 0.038]], { depth: 0.005, bevel: 0.0014 }), polish), { rotate: [0, 0, turn], at: [(x * w) / 2, (y * h) / 2, front - 0.0006] });
  });
  const covers = [slab(kit, [w, h, 0.0095], [0, 0, 0.00475 - front]), slab(kit, [w, h, 0.0095], [0, 0, front - 0.00475]), slab(kit, [0.0095, h, d], [0.003 - w / 2, 0, 0]), pages];
  const mark = sign(kit, "zinn", 0.104, 0.005, ([u, v]) => [u, v, front + 0.0012]), held = (g: BufferGeometry) => kit.place(g, { at: BOOK.at, rotate: [BOOK.lean, 0, 0] });
  return [...covers.map((g): Piece => [held(g), PEWTER]), ...[...corners, mark].map((g): Piece => [held(g), POLISHED])];
}

export function tinBody(kit: Kit): Piece[] {
  const base = prism(kit, [[0.246, 0], [0.246, 0.022], [0.23, 0.026], [0.23, 0.038], [0.216, 0.042], [0.216, 0.056]], { bevel: 0.0026 });
  return [...[...robe(kit), socket(kit), ...arms(kit)].map((g): Piece => [g, PEWTER]), ...[belt(kit), base].map((g): Piece => [g, POLISHED]), ...book(kit)];
}
