// Höhenzüge am Horizont: sechs Staffeln, jede heller und tiefer im Dunst als die davor, mit Feldern, Hecken und Wald auf dem Kamm.
import { BufferAttribute, BufferGeometry } from "three/webgpu";
import { createInk, crown, type Ink } from "./foliage.ts";
import { clamp, smooth, type V3 } from "./plan.ts";
import { DISTANT, dress } from "./shapes.ts";
import { dice } from "./soil/fields.ts";
import { AFAR } from "./tones.ts";

const RAD = Math.PI / 180;
/** Azimut (Grad, von −z nach +x), den das Bild unter dem Zitat sieht, samt Rand */
const SHY = { from: -27, to: 1 } as const;
/** Höchste Höhe, die unter dem Zitat noch hinter dem Kamm verschwindet: Das Auge liegt 1,2 m unter der Kante, 200 m davor. */
export const below = (z: number) => -1.2 + 0.0059 * (200 - z);
/** 0 im Blickfeld des Zitats, 1 weit daneben */
const free = (azimuth: number) => Math.max(smooth(SHY.from, SHY.from - 16, azimuth), smooth(SHY.to, SHY.to + 13, azimuth));

/** `wood`: Wipfel auf dem Kamm, Höhe in m */
type Ridge = { r: number; tall: number; low: number; color: string; seed: number; wood: number };
const RIDGES: readonly Ridge[] = [
  { r: 290, tall: 4, low: -5.6, color: AFAR.ridges[0], seed: 1, wood: 0 },
  { r: 400, tall: 11, low: -4.6, color: AFAR.ridges[1], seed: 2, wood: 8 },
  { r: 520, tall: 19, low: -4.2, color: AFAR.ridges[2], seed: 5, wood: 9 },
  { r: 660, tall: 29, low: -3.2, color: AFAR.ridges[3], seed: 3, wood: 9 },
  { r: 830, tall: 44, low: -8, color: AFAR.ridges[4], seed: 9, wood: 10 },
  { r: 1040, tall: 64, low: -1, color: AFAR.ridges[5], seed: 4, wood: 0 },
];
const crest = ({ tall, low, seed }: Ridge, azimuth: number): number => {
  const a = azimuth * 0.11 + seed * 7.3, side = free(azimuth), roll = 0.5 + 0.28 * Math.sin(a) + 0.15 * Math.sin(a * 2.7 + 1.3) + 0.05 * Math.sin(a * 7.9 + seed) + 0.018 * Math.sin(a * 19 + seed * 2);
  return low + (0.6 + 0.4 * roll) * 1.4 * Math.sin(a * 1.9) * (1 - side) + side * roll * (tall - low);
};
/** Ort auf dem Hang: `down` 0 oben auf dem Kamm, 1 am Fuß */
function onRidge(line: Ridge, azimuth: number, down: number): V3 {
  const top = crest(line, azimuth), foot = Math.min(top - 5, -9), r = line.r - down * (top - foot) * 2.4;
  return [Math.sin(azimuth * RAD) * r, top + (foot - top) * down, -Math.cos(azimuth * RAD) * r];
}
/** Rundung des Hangs: oben gewölbt, unten läuft er aus, dazu der Dunst, der im Tal steht */
const ROWS = [[0, 0.06], [0.1, 0.11], [0.22, 0.2], [0.36, 0.33], [0.52, 0.52], [0.7, 0.75], [0.85, 0.92], [1, 1]] as const;
/** Dunst an einer Stelle des Hangs. `lost`: 1 unter dem Zitat, dort verschwindet der Zug fast darin */
const fogAt = (down: number, lost: number) => { const n = Math.max(1, ROWS.findIndex(([d]) => d >= down)), [a, low] = ROWS[n - 1]!, [b, high] = ROWS[n]!, fog = low + ((high - low) * (down - a)) / (b - a); return fog + (1 - fog) * 0.8 * lost; };
/** Felder am Hang: hell, wo gemäht ist, dunkel, wo Wald oder Brache steht */
const field = (line: Ridge, azimuth: number, down: number) => { const a = azimuth * line.r * 0.00042 + down * 1.3 + line.seed, b = Math.sin(a * 2.3) + 0.6 * Math.sin(a * 5.9 + down * 7); return 1 + 0.2 * clamp(b * 1.6, -1, 1) + 0.07 * Math.sin(a * 41); };

function ridge(line: Ridge): BufferGeometry {
  const points: number[] = [], index: number[] = [], extra: (readonly [fog: number, tint: number])[] = [], count = 620, w = ROWS.length;
  for (let i = 0; i <= count; i++) {
    const azimuth = -84 + (i / count) * 164, lost = 1 - free(azimuth);
    for (const [down] of ROWS) { points.push(...onRidge(line, azimuth, down)); extra.push([fogAt(down, lost), field(line, azimuth, down)]); }
    if (i) for (let j = 0; j < w - 1; j++) { const b = i * w + j, a = b - w; index.push(a, a + 1, b, b, a + 1, b + 1); }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(points), 3));
  g.setIndex(index); g.computeVertexNormals();
  const out = dress(g, line.color, DISTANT), { look, color } = out.attributes, source = g.index!;
  for (let i = 0; i < source.count; i++) { const [fog, tint] = extra[source.getX(i)]!; look!.setY(i, fog); color!.setXYZ(i, color!.getX(i) * tint, color!.getY(i) * tint, color!.getZ(i) * tint); }
  return out;
}

/** Wald auf dem Kamm in ungleichen Stücken und Hecken den Hang hinab. Wo ein Zug im Dunst verschwindet, stünden die Wipfel als heller Saum vor dem nächsten, dort fehlen sie. */
function woods(ink: Ink, line: Ridge): void {
  const roll = dice(300 + line.seed), leaf = line.r * 0.0026, step = (line.wood * 0.3) / line.r / RAD;
  ink.color(line.color, 0.62);
  for (let a = -80; a < 76; a += step * (0.6 + 0.9 * roll())) {
    const stand = Math.sin(a * 0.31 + line.seed * 3) + 0.7 * Math.sin(a * 0.83 + line.seed) + 0.35 * Math.sin(a * 3.1), hidden = 1 - free(a);
    if (stand < 0.35 || hidden > 0.08) continue;
    const down = 0.1 * roll(), at = onRidge(line, a, down), tall = Math.min(line.wood * (0.6 + 0.5 * roll()) * smooth(0.35, 0.8, stand), below(at[2]) - at[1] + 99 * free(a));
    if (tall > line.wood * 0.35) crown(ink, roll, at, tall, leaf, fogAt(down, hidden));
  }
  for (let n = 0; n < 16; n++) {
    const from = -78 + 9.6 * n + 5 * roll(), slant = 5 * (roll() - 0.5);
    if (free(from) > 0.9) for (let k = 0.08; k < 0.62; k += 0.026) crown(ink, roll, onRidge(line, from + slant * k, k), line.wood * (0.22 + 0.2 * roll()), leaf * 0.8, fogAt(k, 0));
  }
}
export function* ridges(): Generator<string, BufferGeometry[]> {
  const ink = createInk(), out: BufferGeometry[] = [];
  for (const line of RIDGES) { if (line.wood) woods(ink, line); out.push(ridge(line)); yield "Ferne"; }
  return [...out, ink.done()];
}
