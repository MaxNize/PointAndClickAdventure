// Schreibzeug, alles auf Kante. Frei bleiben müssen: die Mitte vor Ordo Cera (dort liegen seine Hände), vorn der Streifen für die Beweise und
// in Kapitel 3 für Siegel und Splitter (`buero-foerderung`), hinten links der Fuß der Lampe.
import type { BufferGeometry, Object3D } from "three";
import { deskThings } from "./things.ts";
import { paper, ribbons } from "../kit/paper.ts";
import type { V2, V3 } from "../kit/solid.ts";
import { type Goods, stack } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";
import { own, TOP } from "./desk.ts";

/** Mitte der Flamme, `siegelkerze` in lights.json steht am selben Ort */
export const FLAME: V3 = [0.7, 0.95, -0.2];
const silver = (kit: Kit, g: BufferGeometry, tone = 0): BufferGeometry => kit.paintWear(kit.paint(g, { tone, dirt: 0 }), { amount: 0.3, dirt: 0.5, radius: 0.006 });
const at = (kit: Kit, g: BufferGeometry, x: number, z: number, y = 0, turn = 0) => kit.place(g, { at: [x, TOP + y, z], rotate: [0, turn, 0] });

/** Leuchter mit Tropfschale, Kerze und frischer Wachsnase */
function candle(kit: Kit): Goods {
  const [x, y, z] = FLAME, high = y - TOP - 0.026, stick = kit.lathe([[0, 0], [0.036, 0], [0.038, 0.003], [0.033, 0.007], [0.016, 0.011], [0.009, 0.018], [0.008, 0.03], [0.012, 0.036], [0.026, 0.04], [0.028, 0.043], [0.025, 0.043], [0.013, 0.04], [0.013, 0.054], [0.0142, 0.056], [0.0115, 0.056], [0.0115, 0.044], [0, 0.044]], { segments: 34, bevel: 0 });
  const wax = kit.deform(kit.lathe([[0, 0.045], [0.0108, 0.045], [0.0104, 0.06], [0.0103, 0.08], [0.0102, 0.1], [0.0103, high - 0.005], [0.0095, high], [0.0066, high - 0.003], [0, high - 0.006]], { segments: 22, bevel: 0, crease: 70 }), (p) => { const a = Math.atan2(p.z, p.x), run = Math.max(0, Math.cos(a - 0.9)) ** 14 * Math.min(1, Math.max(0, (p.y - 0.058) / 0.02)); p.x *= 1 + 0.2 * run; p.z *= 1 + 0.2 * run; });
  const wick = kit.place(kit.bevelBox(0.0016, 0.01, 0.0016, { bevel: 0, rim: 0 }), { at: [0, high - 0.001, 0] });
  return { "stahl-blank": [at(kit, silver(kit, stick), x, z)], papier: [at(kit, own(kit.paint(wax, { tone: 0.95, dirt: 0 })), x, z)], tafel: [at(kit, own(wick), x, z)] };
}
export function flame(kit: Kit): Object3D {
  const g = kit.lathe([[0, -0.0155], [0.0036, -0.0135], [0.0054, -0.0075], [0.0049, 0], [0.0026, 0.008], [0.0009, 0.0135], [0, 0.015]], { segments: 12, bevel: 0, crease: 80 }), mesh = kit.mesh(kit.place(g, { at: FLAME }), "leuchten-flamme", { castShadow: false });
  mesh.userData.glow = 1.1;
  return kit.pivot("siegelkerze-flamme", [0, 0, 0], mesh);
}
/** Zwei Stangen Siegelwachs, eine angeschmolzen, Petschaft mit gedrechseltem Griff, ein Löffel mit erstarrtem Wachs */
function sealing(kit: Kit): Goods {
  const bar = (long: number) => kit.place(kit.bevelBox(0.0115, 0.0085, long, { bevel: 0.0016, segments: 2, rim: 0 }), { at: [0, 0.0043, 0] }), red = (g: BufferGeometry) => own(kit.paintWear(kit.paint(g, { tone: -1, dirt: 0.25 }), { amount: 0.15, dirt: 0.5, radius: 0.003 }));
  const molten = kit.deform(kit.refine(bar(0.074), 0.012), (p) => { const t = Math.max(0, (p.z - 0.022) / 0.015); p.x *= 1 + 0.35 * Math.min(1, t) * (1 - p.y * 60); p.y *= 1 - 0.32 * Math.min(1, t); p.z += t * 0.003 * Math.cos(p.x * 240); });
  const grip = kit.lathe([[0, 0.02], [0.0062, 0.02], [0.0058, 0.027], [0.0105, 0.04], [0.0128, 0.056], [0.0108, 0.07], [0.0052, 0.079], [0, 0.081]], { segments: 22, bevel: 0 }), foot = kit.lathe([[0, 0], [0.0128, 0], [0.0135, 0.0015], [0.0132, 0.007], [0.0088, 0.0105], [0.0068, 0.0165], [0.0078, 0.019], [0.0068, 0.0215], [0, 0.0215]], { segments: 26, bevel: 0 });
  const drops = [[0.712, 0.262, 0.0062], [0.727, 0.279, 0.0032]].map(([x, z, r]) => at(kit, red(kit.lathe([[0, 0], [r!, 0], [r! * 0.95, 0.0012], [r! * 0.5, 0.0021], [0, 0.0023]], { segments: 16, bevel: 0 })), x!, z!));
  return { "lack-rot": [at(kit, red(bar(0.092)), 0.717, 0.05), at(kit, red(molten), 0.737, 0.041), ...drops], "stahl-blank": [at(kit, silver(kit, foot), 0.727, -0.06)], gummi: [at(kit, own(kit.paint(grip, { tone: -1, dirt: 0 })), 0.727, -0.06)] };
}
/** Eine Zeile Schrift, die man aus der Nähe nicht lesen kann: Wörter aus Auf- und Abstrichen */
function hand(kit: Kit, long: number, y: number, seed: string): V2[][] {
  const random = kit.rng(seed), words: V2[][] = [];
  for (let x = -0.078; x < -0.078 + long;) {
    const letters = 3 + Math.floor(random() * 6), word: V2[] = [];
    for (let i = 0; i <= letters * 2; i++) word.push([x + i * 0.0013 + random() * 0.0004, y + (i % 2 ? 0.0032 + (random() > 0.75 ? 0.0036 : random() * 0.0008) : random() * 0.0004 - (random() > 0.88 ? 0.003 : 0))]);
    words.push(word); x += letters * 0.0026 + 0.0042;
  }
  return words;
}
/** Das Blatt, an dem er schreibt: Es ist zur Hälfte voll */
function writing(kit: Kit): Goods {
  const wide = 0.205, high = 0.29, { page, lay } = paper(kit, { wide, high, seed: "seite", tone: 0.95, worn: 0.08, step: 0.03 });
  const rows = [0.15, 0.155, 0.148, 0.156, 0.15, 0.153, 0.062].flatMap((long, i) => hand(kit, long, 0.245 - i * 0.0155, `zeile-${i}`));
  // Er liest es von hinten, deshalb liegt es verkehrt herum
  const lie = (g: BufferGeometry) => own(kit.place(kit.place(g, { rotate: [-90, 0, 0] }), { at: [0.02, TOP + 0.0002, -0.3], rotate: [0, 180, 0] }));
  return { papier: [lie(page)], tafel: [lie(lay([ribbons(rows, 0.0005)]))] };
}
export const writingSet = (kit: Kit): Goods => stack(candle(kit), sealing(kit), writing(kit), deskThings(kit, silver, at));
