// Klemmbrett und Schreibfeder, jedes im eigenen Raum seines Gelenks gebaut: Brett mit runden Ecken und Fase, drei Bogen Papier mit
// Zeilen, Klemme mit Rolle und Zunge. Größe und Lage sind die der Lieferung, das Brett ist etwas dünner, damit die Finger es umfassen.
import { Net } from "../kit/figur/mesh.ts";
import { rng } from "../kit/figur/random.ts";
import { keyed, mix, smooth, v3, type RGB } from "../kit/figur/shape.ts";
import { plate, rounded } from "./small.ts";

/** Halbe Breite, halbe Höhe und halbe Dicke des Bretts, Höhe des obersten Bogens */
export const BOARD = { w: 0.0725, h: 0.1076, thick: 0.0024, paper: 0.0042 } as const;
/** Der oberste Bogen hebt sich an der Ecke unten rechts */
const curl = (x: number, y: number): number => 0.0085 * smooth(0.055, 0.13, x * 0.62 - y * 0.78) ** 1.4 + 0.0007 * Math.sin(y * 30 + x * 18);

export function buildBoard(paint: { wood: RGB; paper: RGB; ink: RGB; metal: RGB }): { wood: Net; paper: Net; ink: Net; clip: Net } {
  const wood = new Net("holz", paint.wood), paper = new Net("papier", paint.paper), ink = new Net("schrift", paint.ink), clip = new Net("klemme", paint.metal), next = rng(7);
  plate(wood, { outline: rounded(BOARD.w * 2, BOARD.h * 2, 0.0095), steps: 48, low: -BOARD.thick, high: BOARD.thick, bevel: 0.0009 });
  // Drei Bogen, leicht gegeneinander verdreht
  for (const [k, turn, dx] of [[0, 0.016, 0.0012], [1, -0.011, -0.0008], [2, 0.002, 0]] as const) paper.cloth(9, 13, (u, v) => { const x = mix(-0.0632, 0.0632, u), y = mix(0.0905, -0.0985, v), c = Math.cos(turn), s = Math.sin(turn); return v3(x * c - y * s + dx, x * s + y * c, BOARD.thick + 0.0005 + k * 0.00062 + (k === 2 ? curl(x, y) : 0)); }, { thick: 0.0004, open: "us" });
  // Kopfzeile, dann je Zeile ein Kästchen und ein Strich, ein paar davon ausgefüllt
  const line = (x0: number, x1: number, y: number, thick: number) => { const base = ink.count, z = (x: number, yy: number) => BOARD.thick + 0.0021 + curl(x, yy); for (const [x, yy] of [[x0, y - thick], [x1, y - thick], [x1, y + thick], [x0, y + thick]] as const) ink.point(v3(x, yy, z(x, yy)), v3(0, 0, 1), [x, yy]); ink.index.push(base, base + 1, base + 2, base, base + 2, base + 3); };
  line(-0.03, 0.03, 0.071, 0.0013);
  for (let k = 0; k < 8; k++) { const y = 0.05 - k * 0.0162; line(-0.0525, -0.0475, y, 0.0025); line(-0.041, mix(0.012, 0.05, next()), y, 0.00055); if (k < 5) line(0.0515 - next() * 0.004, 0.0565, y, 0.0011); }
  // Klemme: Grundplatte, Rolle, gebogene Zunge mit Griffkante
  plate(clip, { outline: rounded(0.052, 0.0165, 0.003), steps: 28, low: BOARD.thick, high: BOARD.thick + 0.0013, bevel: 0.0004, lift: (_, y) => 0 * y });
  const base = 0.0965, bent = keyed([[0, 0.0032], [0.18, 0.0066], [0.4, 0.0072], [0.7, 0.0046], [0.9, 0.0033], [1, 0.0046]]), out = keyed([[0, base + 0.009], [0.18, base + 0.0082], [0.4, base + 0.001], [0.7, base - 0.0085], [0.9, base - 0.0125], [1, base - 0.0142]]);
  clip.cloth(12, 12, (u, v) => v3(mix(-0.0235, 0.0235, u) * mix(1, 0.94, v), out(v), BOARD.thick + bent(v)), { thick: 0.0011, open: "ous" });
  clip.tube(14, 8, (t) => v3(mix(-0.0265, 0.0265, t), base + 0.0075, BOARD.thick + 0.0038), () => 0.0026, { length: 0.053, up: v3(0, 0, 1) });
  for (let i = 0; i < clip.position.length / 3; i++) if (i < 28 * 9) clip.position[i * 3 + 1]! += base;
  return { wood, paper, ink, clip };
}

/** Feder: Spitze im Ursprung, Kiel nach +y mit leichtem Schwung, die Fahne beiderseits mit wenigen Einschnitten */
export function buildQuill(paint: { shaft: RGB; vane: RGB }): Net {
  const net = new Net("feder", paint.vane), LONG = 0.172, bend = (y: number) => 0.0105 * (y / LONG) ** 2.2, path = (t: number) => v3(bend(t * LONG), t * LONG, 0);
  net.tube(26, 7, path, (t) => keyed([[0, 0.0003], [0.035, 0.001], [0.1, 0.0019], [0.45, 0.0017], [1, 0.0004]])(t), { length: LONG, up: v3(0, 0, 1) });
  const width = keyed([[0, 0.0015], [0.12, 0.0075], [0.35, 0.0125], [0.7, 0.0118], [0.9, 0.0068], [1, 0.0008]]), from = 0.066, cuts = [0.31, 0.68];
  for (const side of [-1, 1]) for (const flip of [false, true]) net.grid(5, 40, (u, v) => {
    const k = flip === side > 0 ? 1 - u : u, y = mix(from, LONG + 0.004, v), notch = cuts.reduce((d, at) => Math.max(d, 0.42 * smooth(0.03, 0, Math.abs(v - at - (side > 0 ? 0.06 : 0)))), 0), out = width(v) * (side > 0 ? 1 : 0.72) * (1 - notch * smooth(0.35, 1, k));
    // Die Strahlen laufen schräg nach oben, die Fahne wölbt sich zur Rückseite
    return v3(bend(y) + side * (0.0009 + k * out), y + k * out * 0.85, -0.0032 * k * k + (flip ? -0.0004 : 0.0004) + 0.0003 * Math.sin(v * 37) * k);
  });
  return net;
}
