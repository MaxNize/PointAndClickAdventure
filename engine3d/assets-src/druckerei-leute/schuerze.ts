// Schürze der rechten Person, als Teil der Vorlage gebaut: Sie hängt an denselben Gelenken wie das Hemd und beugt sich deshalb mit.
import type { Source, SourcePart } from "../kit/import/read.ts";

const TOP = 1.25, WAIST = 1.06, LOW = 0.5, COLS = 14, ROWS = 14;
/** Halbe Breite und Abstand nach vorn in dieser Höhe: Latz, Bund, weiter Schurz */
const shapeAt = (y: number): { half: number; out: number } => {
  if (y > WAIST) { const t = (TOP - y) / (TOP - WAIST); return { half: 0.062 + 0.05 * t ** 2, out: 0.078 }; }
  const t = (WAIST - y) / (WAIST - LOW);
  return { half: 0.122 + 0.045 * t, out: 0.078 + 0.055 * t };
};

export function apron({ bones }: Pick<Source, "bones">): SourcePart {
  const position: number[] = [], normal: number[] = [], joint: number[] = [], weight: number[] = [], index: number[] = [], id = (name: string) => bones.findIndex((b) => b.name === name), n = COLS + 1;
  for (const back of [0, 1]) for (let r = 0; r <= ROWS; r++) for (let c = 0; c <= COLS; c++) {
    // Reihen dicht am Bund, dort knickt der Umriss
    const y = r <= 5 ? TOP - ((TOP - WAIST) * r) / 5 : WAIST - ((WAIST - LOW) * (r - 5)) / (ROWS - 5), u = (c / COLS) * 2 - 1, { half, out } = shapeAt(y), hang = Math.max(0, (WAIST - y) / (WAIST - LOW));
    // Um den Körper gelegt, unten in Falten
    const a = u * 1.35, fold = hang * 0.012 * Math.cos(u * 9 + 0.6);
    position.push(half * Math.sin(a) * 1.02, y - hang * 0.012 * u * u, out * Math.cos(a) * 0.92 + 0.004 + fold - back * 0.005);
    normal.push(0, 0, back ? -1 : 1);
    const up = Math.min(1, Math.max(0, (y - 1.02) / 0.16));
    joint.push(id("chest"), id("hips"), 0, 0); weight.push(up, 1 - up, 0, 0);
  }
  const at = (back: number, r: number, c: number) => back * n * (ROWS + 1) + r * n + c, quad = (a: number, b: number, c: number, d: number) => index.push(a, b, c, a, c, d);
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) { quad(at(0, r + 1, c), at(0, r + 1, c + 1), at(0, r, c + 1), at(0, r, c)); quad(at(1, r, c), at(1, r, c + 1), at(1, r + 1, c + 1), at(1, r + 1, c)); }
  for (let c = 0; c < COLS; c++) { quad(at(1, ROWS, c), at(1, ROWS, c + 1), at(0, ROWS, c + 1), at(0, ROWS, c)); quad(at(0, 0, c), at(0, 0, c + 1), at(1, 0, c + 1), at(1, 0, c)); }
  for (let r = 0; r < ROWS; r++) { quad(at(0, r, 0), at(1, r, 0), at(1, r + 1, 0), at(0, r + 1, 0)); quad(at(1, r, COLS), at(0, r, COLS), at(0, r + 1, COLS), at(1, r + 1, COLS)); }
  const count = position.length / 3;
  return { name: "schuerze", position: Float32Array.from(position), normal: Float32Array.from(normal), uv: new Float32Array(count * 2), color: new Float32Array(count * 3), joint: Uint16Array.from(joint), weight: Float32Array.from(weight), index: Uint32Array.from(index) };
}
