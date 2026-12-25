// Reginas Rock: vierzehn Kellerfalten, an der Taille gelegt und niedergesteppt, die sich zum Saum hin öffnen. Dazu die Schärpe
// am Bund und der helle Saum mit Kante und Innenseite.
import { Net } from "../kit/figur/mesh.ts";
import { noise3 } from "../kit/figur/random.ts";
import { fold, keyed, mix, smooth, v3, type RGB, type Surface } from "../kit/figur/shape.ts";

const PLEATS = 14, TOP = 1.021, LOW = 0.7;
const wide = keyed([[0, 0.0785], [0.16, 0.0945], [0.45, 0.1135], [0.72, 0.133], [1, 0.1745]]), deep = keyed([[0, 0.0655], [0.2, 0.0855], [0.5, 0.104], [0.8, 0.1235], [1, 0.1455]]);
/** Verlauf durch eine Falte: Anteil der Breite und Tiefe. Außenbahn, umgelegte Kante, Grund, Kante. */
const PATH: readonly (readonly [number, number, number])[] = [
  // s, seitlich: 0 linke Kante der Bahn, 1 rechte Kante, 2 Mitte des Grunds; Tiefe 0 bis 1
  [0, 0, 0.1], [0.05, 0.02, 0], [0.3, 0.33, 0], [0.45, 0.66, 0], [0.6, 0.98, 0], [0.65, 1, 0.1], [0.69, 0.95, 0.35], [0.74, 0.9, 0.75], [0.8, 1.35, 0.98], [0.86, 2, 1], [0.92, 2.65, 0.98], [0.96, 3.1, 0.75], [1, 3.05, 0.35],
];
function inPleat(s: number): [number, number] { let i = PATH.findIndex((p) => p[0] >= s); i = Math.max(1, i < 0 ? PATH.length - 1 : i); const a = PATH[i - 1]!, b = PATH[i]!, t = (s - a[0]) / (b[0] - a[0]); return [mix(a[1], b[1], t), mix(a[2], b[2], t)]; }

/** Fläche des Rocks. `v` 0 am Bund, 1 am Saum */
export const skirtAt: Surface = (u, v) => {
  const x = u * PLEATS, k = Math.floor(x + 1e-9), [side, sunk] = inPleat(Math.min(1, x - k)), swing = noise3(k * 3.1, 1, 2), open = 0.03 + (0.27 + 0.1 * swing) * smooth(0.1, 1, v), left = open / 2, right = 1 - open / 2;
  const t = side <= 1 ? mix(left, right, side) : side <= 2 ? mix(right, 1, side - 1) : mix(1, 1 + left, side - 2), turn = ((k + t + 0.5) / PLEATS) * Math.PI * 2, s = Math.sin(turn), c = Math.cos(turn), a = wide(v), b = deep(v), r = 1 / Math.hypot(s / a, c / b);
  const face = side < 1 ? Math.sin(Math.PI * Math.min(1, side)) : 0, depth = mix(0.0035, 0.0165, smooth(0, 0.85, v)), soft = noise3(s * 5, v * 3.2, c * 5);
  const out = r - sunk * depth + face * (0.0028 * v + 0.002 * v * swing) + 0.006 * smooth(0.25, 1, v) * soft + 0.0022 * smooth(0.12, 0.3, v) * fold(side * 2.4 + swing * 3 + v * 2) * (1 - sunk);
  return v3(out * s, mix(TOP, LOW, v) + v * (0.0035 * swing - 0.004 * soft) + 0.0025 * sunk * v, out * c);
};

export function buildSkirt(paint: { cloth: RGB; lining: RGB; hem: RGB; sash: RGB }): Net[] {
  const cloth = new Net("rock", paint.cloth), lining = new Net("rockfutter", paint.lining), hem = new Net("saum", paint.hem), sash = new Net("schaerpe", paint.sash), cols = PLEATS * 18;
  cloth.cloth(cols, 22, skirtAt, { thick: 0.0018, closed: true, inside: lining, open: "u" });
  // Saumblende: liegt auf, oben und unten mit einer Paspel
  hem.grid(cols, 4, (u, v) => skirtAt(u, mix(0.945, 1.002, v)), { closed: true, offset: 0.0012 });
  for (const at of [0.944, 1.0]) hem.tube(cols, 5, (t) => { const p = skirtAt(t % 1, at), q = skirtAt(t % 1, at - 0.02), out = v3(p.x, 0, p.z).normalize(); return p.addScaledVector(out, 0.0011).setY((p.y + q.y * 0.02) / 1.02); }, () => 0.0013, { length: 0.9 });
  // Schärpe: gelegte Seide mit drei losen Falten
  sash.cloth(72, 14, (u, v) => { const turn = u * Math.PI * 2, s = Math.sin(turn), c = Math.cos(turn), k = v * 3 + 0.35 * Math.sin(turn * 2 + 1) + 0.25 * noise3(s * 3, 2, c * 3), out = 1 / Math.hypot(s / 0.0815, c / 0.0695) + 0.0024 * fold(k * Math.PI / 1.0) + 0.0018 * Math.sin(Math.PI * v); return v3(out * s, mix(1.0365, 1.013, v) + 0.0012 * Math.sin(turn * 3), out * c); }, { thick: 0.0018, closed: true, open: "ou" });
  return [cloth, lining, hem, sash];
}
