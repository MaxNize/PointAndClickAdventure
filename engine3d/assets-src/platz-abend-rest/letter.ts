// Der Brief auf dem Boden, nach `brief-der-eltern`: vier Seiten, im selben Drittel geknickt. Er war lange gefaltet, deshalb steht rechts das
// obere Drittel wieder auf. Der Knick zeigt zur Sonne: Stünde er quer, läge das ganze Blatt in seinem eigenen Schatten.
import type { BufferGeometry } from "three";
import { paper, ribbons } from "../kit/paper.ts";
import type { V2 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";

const WIDE = 0.142, HIGH = 0.19, LOW = 0.064, TOP = 0.127;
/** Drehung auf dem Boden, Ort und Höhe des Knicks, wie weit das obere und das untere Drittel aufstehen (Grad) */
type Page = { turn: number; at: readonly [x: number, y: number, z: number]; top: number; low: number; tone: number };
const PAGES: readonly Page[] = [
  { turn: -38, at: [0.05, 0.001, 0.03], top: 5, low: 3, tone: 0.55 }, { turn: -66, at: [0.056, 0.0035, 0.004], top: 24, low: 5, tone: 0.75 },
  { turn: -59, at: [0.05, 0.006, 0.01], top: 37, low: 7, tone: 0.7 }, { turn: -63, at: [0.048, 0.0085, 0.012], top: 52, low: 9, tone: 0.95 },
];
const RAD = Math.PI / 180;
/** Knickt das Blatt um eine Linie quer, ohne es zu dehnen */
function fold(p: { y: number; z: number }, line: number, angle: number, side: 1 | -1): void {
  const far = (p.y - line) * side;
  if (far <= 0) return;
  const a = angle * RAD, z = p.z;
  p.y = line + side * (far * Math.cos(a) - z * Math.sin(a)); p.z = far * Math.sin(a) + z * Math.cos(a);
}
/** Zeilen einer Handschrift. Lesen kann sie von hier niemand. */
function rows(kit: Kit): V2[][] {
  const random = kit.rng("zeilen");
  return Array.from({ length: 7 }, (_, i) => { const y = 0.166 - i * 0.021, long = i === 6 ? 0.05 : 0.1 + 0.018 * random(); return Array.from({ length: 15 }, (_, k): V2 => [-0.058 + (long * k) / 14, y + (k % 2 ? 0.0017 : -0.0012) * (0.5 + random())]); });
}

export function letter(kit: Kit): { pages: BufferGeometry; ink: BufferGeometry } {
  const ink: BufferGeometry[] = [], pages = PAGES.map(({ turn, at, top, low, tone }, i) => {
    const { page, lay } = paper(kit, { wide: WIDE, high: HIGH, seed: `seite-${i}`, tone, worn: 0.5, step: 0.0155, wet: 0.0008, folds: { y: [[LOW, 0], [TOP, 0]] } });
    const put = (g: BufferGeometry) => { const out = kit.place(kit.place(kit.deform(g, (p) => { fold(p, TOP, top, 1); fold(p, LOW, low, -1); }), { at: [0, -HIGH / 2, 0] }), { rotate: [-90, 0, 0] }), set = kit.place(out, { at, rotate: [0, turn, 0] }); set.userData.painted = true; return set; };
    if (i === PAGES.length - 1) ink.push(put(lay([ribbons(rows(kit), 0.0007)])));
    return put(page);
  });
  return { pages: kit.merge(...pages), ink: kit.merge(...ink) };
}
