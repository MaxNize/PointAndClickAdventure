// Ein Streifen aus dem Notizbuch: von Hand schmal geschnitten, weil ihm Papier zu schade war, mit einem Satz und darüber den Tönen. Keine
// gerissene Seite, das ist verworfen (Rätsel K2-R04). Er liegt flach auf y = 0, Ursprung in seiner Mitte.
import type { BufferGeometry } from "three";
import { finer } from "../kit/finer.ts";
import { paper, pen, ribbons } from "../kit/paper.ts";
import type { Placement } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { COLUMN, HAND, neume, type Strip } from "./measures.ts";

const HIGH = COLUMN.empty - 0.0022, FOOT = 0.0068;
const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };

/** Töne über den Wörtern: kräftige Striche, mit einer feinen Linie verbunden */
function tones(kit: Kit, tune: NonNullable<Strip["tune"]>, wide: number, foot: number): BufferGeometry[] {
  const step = wide * 0.27, { strokes, links } = neume(tune, { step, high: 0.0072, long: 0.0095 }), move = (g: BufferGeometry) => kit.place(g, { at: [-step, foot, 0] });
  return [move(ribbons(strokes, 0.0007)), move(ribbons(links, 0.0002))];
}

export function strip(kit: Kit, id: string, { words, tune, wide }: Strip) {
  const random = kit.rng(`streifen-${id}`), [lean, tip, flank] = [random() - 0.5, random() - 0.5, random() - 0.5], real = wide - 0.0016;
  /** Ein Ende rollt sich ein wenig, nie unter die Unterlage */
  const curl = (x: number, y: number) => { const u = (x / real) * Math.sign(lean) + 0.5, v = y / HIGH; return 0.0013 * Math.max(0, u - 0.55) ** 2 * 4.9 * (0.5 + 0.5 * Math.abs(v - 0.5) * 2) + 0.00025 * Math.max(0, Math.sin(x * 70 + tip * 9)); };
  const { page, lay } = paper(kit, { wide: real, high: HIGH, seed: `streifen-${id}`, tone: 1 - 0.12 * random(), worn: 0.3, step: 0.0022, curl, torn: { left: 0.0003, right: 0.0003, top: 0.00035, bottom: 0.00035 } });
  // Mit der Schere geschnitten: Kein Rand läuft genau gerade
  const cut = kit.deform(page, (p) => {
    const u = p.x / real, v = p.y / HIGH - 0.5;
    p.y += Math.max(0, v) * 2 * (0.0012 * lean * u * 2 - 0.0004) + Math.max(0, -v) * 2 * (0.001 * tip * u * 2 + 0.0004);
    p.x += v * 0.003 * flank * Math.min(1, Math.abs(u) * 2.2);
  });
  const { size, ...hand } = HAND, two = words.length > 1, lines = pen(kit, words, [0, two ? 0.0178 : tune ? FOOT : 0.0118], { size, seed: `streifen-${id}`, align: "center", hand: 0.06, line: 0.0112, wide: 0.0004, ...hand });
  const ink = lay([lines, ...(tune ? tones(kit, tune, wide, 0.0178) : [])]), flat: Placement = { rotate: [-90, 0, 0], at: [0, 0, HIGH / 2] };
  return kit.part(`streifen-${id}`, finer(kit, `papier-${id}`, 2.6, kit.mesh(own(kit.place(cut, flat)), "papier")), kit.mesh(own(kit.place(ink, flat)), "tafel", { castShadow: false }));
}
