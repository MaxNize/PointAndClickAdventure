// Vitas Heft liegt offen auf ihren Knien, quer darüber ein herausgerissenes Blatt mit vier Zeilen, je eine Nummer und die Reihe der Betten.
// Aus dem Blatt wird später die Krankenliste: Papier, Schrift, Rubrik und Riss wie dort. Unter allen Streifen ist die Auflage eben.
import type { BufferGeometry } from "three";
import { finer } from "../kit/finer.ts";
import { paper, pen, ribbons } from "../kit/paper.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { scribble } from "../notizbuch-seiten/book.ts";
import { BEDS, FLAT, ROWS, rowAt, SHEET } from "./measures.ts";
import { own } from "./strips.ts";

const THICK = 0.0006, PAGE = { wide: 0.199, high: 0.19, foot: 0.123 }, TURN = 1.6, LEVEL = FLAT - 0.0011;
/** Vom Stehen ins Liegen: Der Fuß des Blatts liegt zum Betrachter */
const lay = (kit: Kit, g: BufferGeometry, at: V3) => own(kit.place(g, { rotate: [-90, 0, 0], at }));
/** So fällt eine Seite in den Bund, `d`: Abstand zu ihm */
const fold = (d: number) => -0.0045 * Math.exp(-Math.max(0, d) / 0.0035);

/** Eine Hälfte des Hefts: ein paar Bögen, obenauf die Seite. Links steht eine Mitschrift, nicht zu lesen. */
function half(kit: Kit, side: 1 | -1) {
  const random = kit.rng(`heft-${side}`), middle = (side * PAGE.wide) / 2, away = (x: number) => PAGE.wide / 2 + side * x;
  const pages = Array.from({ length: 5 }, (_, i) => {
    const out = i * 0.0009 + random() * 0.0006, top = i === 0;
    return { ...paper(kit, { wide: PAGE.wide + out, high: PAGE.high + (random() - 0.5) * 0.0012, seed: `heft-${side}-${i}`, tone: top ? -0.55 : -0.5 - 0.5 * random(), worn: 0.8, step: top ? 0.0042 : 0.014, curl: (x) => fold(away(x) + out / 2) }), at: [middle + (side * out) / 2, LEVEL - THICK - i * 0.0012, PAGE.foot] as V3 };
  });
  // Am Rand des losen Blatts wird es dunkler, sonst lägen beide wie aus einem Stück da.
  kit.paint(pages[0]!.page, { tone: -1.4, dirt: 0.5, where: ([x, y]) => 0.85 * Math.exp(-((Math.max(0, Math.abs(middle + x) - SHEET.wide / 2) / 0.0052) ** 1.2)) * Math.min(1, Math.max(0, (PAGE.foot - SHEET.top + 0.005 - y) / 0.005)) });
  const lines = [ribbons(Array.from({ length: 19 }, (_, i) => i).filter((i) => ![6, 13].includes(i)).flatMap((i) => scribble(random, [-0.083 + 0.002 * random(), 0.174 - i * 0.0074], [5, 12].includes(i) ? 0.05 : 0.094 - 0.009 * random(), 0.0021)), 0.00016)];
  return { paper: pages.map(({ page, at }) => lay(kit, page, at)), ink: side < 0 ? [lay(kit, pages[0]!.lay(lines), pages[0]!.at)] : [] };
}

/** Die Betten von oben, wie sie im Raum stehen: sechs Striche, das eigene ist ausgezeichnet. */
function rowOfBeds(own: number, random: () => number): { bold: V2[][]; fine: V2[][] } {
  const bold: V2[][] = [], fine: V2[][] = [], shake = () => (random() - 0.5) * 0.0005;
  for (let bed = 1; bed <= BEDS; bed++) {
    const x = (bed - (BEDS + 1) / 2) * 0.0031 + Math.sign(bed - own) * 0.0008, [w, h] = [0.0017, 0.0036];
    if (bed !== own) { fine.push([[x + shake(), -0.0024], [x + shake(), 0.0021 + shake()]]); continue; }
    bold.push([[x - w, -h + shake()], [x - w + shake() / 2, h], [x + w, h + shake()], [x + w, -h], [x - w, -h + shake()]]);
    fine.push([[x - w, h * 0.45], [x + w, h * 0.5]], ...[0, 1, 2].map((i): V2[] => [[x - w, h * 0.1 - i * 0.0015], [x + w, h * 0.32 - i * 0.0015]]));
  }
  return { bold, fine };
}

/** Das lose Blatt. Links ist es herausgerissen, unten rollt es sich ein wenig. */
function sheet(kit: Kit) {
  const high = SHEET.foot - SHEET.top, random = kit.rng("lauschblatt"), up = (z: number) => SHEET.foot - z;
  const { page, lay: on } = paper(kit, { wide: SHEET.wide, high, seed: "lauschblatt", tone: 0.7, torn: { left: 0.0055 }, worn: 0.5, step: 0.0026, curl: (x, y) => 6 * Math.max(0, x - 0.045) ** 2 * Math.max(0, 0.03 - y) * 8 });
  const ink = ROWS.flatMap((bed, i) => {
    const y = up(rowAt(i)), { bold, fine } = rowOfBeds(bed, random), put = (g: BufferGeometry, x: number, dy: number) => kit.place(g, { at: [x, y + dy, 0], rotate: [0, 0, [1.8, -1.4, 2.2, -1][i]!] });
    return [put(pen(kit, [String(bed)], [0, 0], { size: 0.0066, seed: `lauschbett-${bed}`, wide: 0.00062, align: "center" }), -0.0635, -0.0052), put(ribbons(bold, 0.00034), 0.063, 0), put(ribbons(fine, 0.00026), 0.063, 0)];
  });
  const head = up(rowAt(0) - 0.0185), title = pen(kit, ["Bett"], [-0.0715, head], { size: 0.0046, seed: "lauschkopf", wide: 0.00045 }), rule = ribbons([[[-0.072, head - 0.0036], [0, head - 0.0028], [0.0725, head - 0.0034]] as V2[]], 0.0003);
  const at: V3 = [0, FLAT - THICK - 0.0003, SHEET.foot];
  return { page: lay(kit, page, at), ink: lay(kit, on([...ink, title, rule]), at) };
}

/** Der Einband schaut ringsum hervor. */
function cover(kit: Kit): BufferGeometry {
  const [w, d] = [PAGE.wide * 2 + 0.016, PAGE.high + 0.009], slab = kit.place(kit.refine(kit.extrude(kit.rect(w, d, 0.006, 6), { depth: 0.0022, bevel: 0.0007, segments: 2, rim: 0 }), 0.04), { rotate: [-90, 0, 0], at: [0, LEVEL - 0.0102, PAGE.foot - PAGE.high / 2] });
  return own(kit.paintWear(kit.paint(slab, { tone: -0.35, dirt: 0.3 }), { amount: 0.8, dirt: 0.35, radius: 0.005 }));
}

export function heft(kit: Kit) {
  const halves = [half(kit, -1), half(kit, 1)], loose = sheet(kit), turned = (list: BufferGeometry[]) => own(kit.place(kit.merge(...list), { rotate: [0, TURN, 0] }));
  return kit.part("unterlage",
    finer(kit, "seiten", 7, kit.mesh(own(kit.merge(turned(halves.flatMap((h) => h.paper)), loose.page)), "papier")),
    finer(kit, "einband", 2.4, kit.mesh(turned([cover(kit)]), "leder")),
    kit.mesh(own(kit.merge(turned(halves.flatMap((h) => h.ink)), loose.ink)), "tafel", { castShadow: false }),
  );
}
