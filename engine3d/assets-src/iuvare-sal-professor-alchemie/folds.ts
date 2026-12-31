// Falten nachzeichnen: Im Gegenlicht kommt von vorn kaum Licht an, dort trägt allein die gemalte Verdeckung die Form. Täler werden dunkler, Grate
// bekommen Abrieb wie an oft gewaschenem Tuch. Dazu ein paar alte, blasse Flecken.
import { smooth, type FreshPart } from "../kit/figur/shape.ts";
import { bell, eased, knots } from "./cloth.ts";
import { holeShare } from "./coat.ts";

/** Höhe je Punkt über dem geglätteten Tuch, in Metern. Täler sind negativ. `rounds` bestimmt, wie breite Falten zählen: 14 rund 1,5 cm, 90 rund 4 cm */
function heights(part: FreshPart, rounds: number): Float32Array {
  const { position, normal } = part, { seat, near, at } = knots(part);
  let now = at;
  for (let round = 0; round < rounds; round++) now = eased(now, near, () => 0.6);
  return Float32Array.from(seat, (own, i) => [0, 1, 2].reduce((sum, k) => sum + (position[i * 3 + k]! - now[own * 3 + k]!) * normal[i * 3 + k]!, 0));
}

/** Alte Flecken auf dem Kittel: Mitte, Radius in Metern, Kraft */
const STAINS = [[[0.103, 0.798, 0.074], 0.021, 0.42], [[0.13, 0.733, 0.051], 0.011, 0.48], [[-0.089, 0.656, 0.078], 0.026, 0.38], [[0.088, 1.17, 0.063], 0.013, 0.42], [[0.052, 0.615, -0.087], 0.03, 0.38], [[-0.082, 1.24, -0.073], 0.015, 0.4]] as const;
/** Ein eingetrockneter Fleck ist innen blass und am Rand dunkler */
function stained(x: number, y: number, z: number): number {
  let left = 1;
  for (const [[a, b, c], radius, strong] of STAINS) {
    const dx = x - a, dy = y - b, dz = z - c, far = Math.hypot(dx, dy, dz) / radius / (1 + 0.22 * Math.sin(Math.atan2(dy, dx + dz) * 3 + a * 90));
    left *= 1 - strong * (0.55 * smooth(1.05, 0.8, far) + 0.45 * bell(far, 0.88, 0.16));
  }
  return left;
}

/** Zwischen den Beinen ist es dunkel. Streift der Blick dort das Tuch, leuchtete es im Gegenlicht sonst als heller Keil */
const between = (x: number, y: number): number => 1 - 0.88 * smooth(0.034, 0.008, Math.abs(x)) * smooth(0.45, 0.66, y) * smooth(1.02, 0.96, y);

/** Je Teil: wie dunkel feine und breite Täler werden, 0 bis 1, dann der Abrieb der Fläche und wie viel die Grate dazubekommen. Leinen ist überall ausgewaschen, in den Tälern hat es seine Farbe behalten */
const DEEP: Readonly<Record<string, readonly [fine: number, broad: number, washed: number, worn: number]>> = {
  mantel: [0.5, 0.34, 0.82, 0.25], aermel: [0.52, 0.34, 0.82, 0.25], revers: [0.45, 0.25, 0.9, 0.2], tasche: [0.42, 0.2, 0.86, 0.25], umschlag: [0.48, 0.22, 0.92, 0.2], hose: [0.5, 0.5, 0, 0.5], schal: [0.5, 0.45, 0, 0], weste: [0.35, 0, 0, 0.4],
};
/** Die Enden des Halstuchs hängen dicht vor der dunklen Weste. Dort ist das Tuch heller ausgewaschen als am Hals und wird höchstens so dunkel: Sonst sähe man vor der Weste nur seinen Rand */
const hanging = (part: string, y: number): number => (part === "schal" ? smooth(1.405, 1.37, y) : 0), LOOSE = 0.86;
/** Rund um die Naht am Armloch liegt der Ärmel auf dem Kittel. Was Strahlen dort als Tiefe messen, ist nur das Tuch darunter: So dunkel wie hier wird es höchstens */
const SEAM = 0.78, SEWN = ["mantel", "aermel", "revers"];
/** Unter der Achsel des freien Arms verdeckt der hängende Arm das Tuch. Zu sehen ist es nur, wenn er ihn hebt, und dann liegt es offen */
const ARMPIT = 0.66;
const bared = (sleeve: boolean, x: number, y: number, seam: number): number => (x < 0 ? 0 : sleeve ? smooth(0.158, 0.132, x) * smooth(1.13, 1.22, y) : seam);
export function seamLight(part: Pick<FreshPart, "name" | "position">, i: number, light: number): number {
  if (part.name === "schal") return light + hanging(part.name, part.position[i * 3 + 1]!) * Math.max(0, LOOSE * (0.6 + 0.4 * light) - light);
  if (!SEWN.includes(part.name)) return light;
  const [x, y, z] = part.position.subarray(i * 3, i * 3 + 3) as unknown as [number, number, number], seam = smooth(1.75, 1.15, holeShare(Math.atan2(x, z), y)), near = seam * smooth(1.285, 1.32, y);
  return light + Math.max(near * Math.max(0, SEAM - light), bared(part.name === "aermel", x, y, seam) * Math.max(0, ARMPIT - light));
}
/** Faktor auf die gemalte Verdeckung je Punkt. Den Abrieb trägt die Funktion gleich in das Teil ein. */
export function foldLight(part: FreshPart): Float32Array | undefined {
  const deep = DEEP[part.name];
  if (!deep) return undefined;
  const [fine, broad, washed, worn] = deep, small = heights(part, 14), large = heights(part, 90), count = small.length;
  part.second ??= Float32Array.from({ length: count * 2 }, (_, i) => (i % 2 ? 0.5 : 0));
  for (let i = 0; i < count; i++) part.second[i * 2] = Math.max(part.second[i * 2]!, 0.9 * hanging(part.name, part.position[i * 3 + 1]!), washed * (1 - 0.9 * smooth(0.0001, -0.0014, small[i]!)) * (1 - 0.6 * smooth(0, -0.007, large[i]!)) + worn * smooth(0.0004, 0.0021, small[i]!));
  return small.map((d, i) => (1 - fine * smooth(0.0001, -0.0016, d)) * (1 - broad * smooth(0, -0.0075, large[i]!)) * (part.name === "mantel" ? stained(part.position[i * 3]!, part.position[i * 3 + 1]!, part.position[i * 3 + 2]!) : part.name === "hose" ? between(part.position[i * 3]!, part.position[i * 3 + 1]!) : 1));
}
