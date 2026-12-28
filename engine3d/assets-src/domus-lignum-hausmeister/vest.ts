// Weste über dem Hemd: vier Bahnen mit Ausschnitt, Armlöchern, Knopfleiste und zwei Paspeltaschen. Jede Kante hat Dicke.
import { Net } from "../kit/figur/mesh.ts";
import { clamp, keyed, mix, smooth, v3, type RGB, type Surface } from "../kit/figur/shape.ts";
import { pressed } from "./apron.ts";
import { mirrored, PI, SIDES, trunk, turnAt, type Turned } from "./body.ts";
import { creased, seam, slub, type Crease } from "./folds.ts";

/** Anteil der Bahn von oben, an dem Ausschnitt und Armloch enden */
export const CHEST = 0.44;
const HEM = 1.02, PIT = 1.216, TIP = 1.3285, NECK = 1.358;
/** Armloch von der Schulterspitze zur Achsel: Winkel und Höhe. `t` 0 oben, 1 unten */
export function armhole(t: number, behind: boolean): [turn: number, y: number] {
  const dip = (behind ? 0.56 : 0.64) * Math.sin(PI * clamp(t)) ** 0.62, y = mix(TIP, PIT, t);
  return [behind ? PI / 2 + dip : PI / 2 - dip, y];
}
type Edge = (v: number) => readonly [turn: number, y: number];
const below = (v: number) => mix(PIT, HEM, (v - CHEST) / (1 - CHEST));
const outer = (behind: boolean): Edge => (v) => (v < CHEST ? armhole(v / CHEST, behind) : [PI / 2, below(v)]);
/** Vorn der Ausschnitt, dann die Knopfleiste: Die linke Bahn liegt oben */
const centre = (side: Turned): Edge => { const lap = side < 0 ? -0.0075 : -0.005, low = 1.2; return (v) => { const t = Math.min(1, v / CHEST), y = v < CHEST ? mix(NECK, low, t) : mix(low, HEM, (v - CHEST) / (1 - CHEST)), x = mix(0.0592, lap, t ** 0.86); return [t < 0.001 ? PI / 2 : turnAt(x, y), y]; }; };
const COLLAR = 0.22;
const spine: Edge = (v) => (v < COLLAR ? [mix(PI / 2, PI, smooth(0, 1, v / COLLAR) * 0.5 + (v / COLLAR) * 0.5), mix(NECK, 1.3485, smooth(0, 1, v / COLLAR))] : [PI, mix(1.3485, HEM, (v - COLLAR) / (1 - COLLAR))]);

/** Zug zum Knopf, Achsel und Taille. Quer in Bogenmetern vom vorderen Rand, längs in der Höhe */
const PULLS: readonly Crease[] = [[0.006, 1.166, 0.074, 1.196, 0.0062, 0.0021, 0.004], [0.006, 1.166, 0.07, 1.146, 0.006, 0.0017, -0.004], [0.006, 1.126, 0.078, 1.142, 0.0066, 0.0019, 0.003], [0.006, 1.126, 0.066, 1.103, 0.006, 0.0016], [0.092, 1.214, 0.038, 1.236, 0.006, 0.0019, 0.004], [0.096, 1.205, 0.052, 1.176, 0.007, 0.0021, -0.004], [0.128, 1.12, 0.07, 1.105, 0.006, 0.0022, 0.003], [0.13, 1.096, 0.082, 1.116, 0.0055, 0.0019]];
const SAGS: readonly Crease[] = [[0.098, 1.222, 0.03, 1.252, 0.0075, 0.0024, 0.006], [0.1, 1.212, 0.04, 1.19, 0.0075, 0.0025, -0.005], [0.125, 1.128, 0.03, 1.142, 0.007, 0.0026, 0.004], [0.125, 1.108, 0.02, 1.112, 0.006, 0.0024, -0.003], [0.12, 1.158, 0.045, 1.168, 0.0065, 0.0018, 0.003]];
const pulls = creased(PULLS), sags = creased(SAGS);

function panel(side: Turned, behind: boolean): Surface {
  const [from, to] = [behind ? spine : centre(side), outer(behind)];
  return (u, down) => {
    // Auf der Schulter biegt sich das Tuch am engsten: Dort liegen die Reihen dichter, sonst schneiden sie die Rundung ab
    const v = down ** 1.4, [a, ya] = from(v), [b, yb] = to(v), k = behind ? 1 - u : u, turn = mix(a, b, k), y = mix(ya, yb, k), p = trunk(turn, y), across = Math.abs(behind ? PI - turn : turn) * 0.09;
    const fold = behind ? sags(across, y) : pulls(across - 0.002 * side, y) * mix(0.3, 1, smooth(0.045, 0.075, across)), lap = behind ? 0 : side < 0 ? 0.0021 * smooth(0.05, 0.014, across) : -0.0008 * smooth(0.02, 0.006, across), edge = behind ? 0 : seam(across - 0.0045 - (side < 0 ? 0 : 0.006), 0.0005, 0.001) * smooth(CHEST, CHEST + 0.04, v);
    // `side` spiegelt die Fläche erst danach: Gefragt wird, ob auf dieser Seite ein Träger liegt
    const free = 1 - pressed(v3(p.x * side, p.y, p.z));
    return trunk(turn, y, ((fold + 0.0007 * side * Math.sin(y * 90) * smooth(0.02, 0.05, across)) + slub(p, 0.0009, 24, side * 3 + (behind ? 7 : 0))) * smooth(0, 0.14, v) * free + lap + edge);
  };
}
/** Paspeltasche: schmale Leiste schräg über dem Bund, darunter ein Schatten */
function pocket(net: Net, side: Turned): void {
  net.cloth(10, 4, mirrored(side, (u, v) => { const x = mix(0.043, 0.079, u), y = 1.157 + 0.006 * u - 0.0115 * v; return trunk(turnAt(x, y), y, 0.0024 + 0.0007 * Math.sin(PI * v) + slub(v3(x, y, 0), 0.0004, 40)); }), { thick: 0.0018 });
}

export const BUTTONS = [1.186, 1.156, 1.126] as const;
export function buildVest(paint: RGB): Net {
  const net = new Net("weste", paint);
  for (const side of SIDES) {
    net.cloth(22, 46, mirrored(side, panel(side, false)), { thick: 0.0024, open: "us" });
    net.cloth(20, 34, mirrored(side, panel(side, true)), { thick: 0.0024, open: "us" });
    pocket(net, side);
  }
  // Rippen: Der Faden läuft lang herab, quer dazu sitzt er etwas gröber
  for (let k = 0; k < net.count; k++) { net.uv[k * 2]! *= 0.72; net.uv[k * 2 + 1]! *= 0.07; }
  return net;
}
/** Runder Verlauf für Knöpfe und Nieten, gemeinsam für alle Teile aus Holz und Metall */
export const DISC = { wide: keyed([[0, 1], [0.18, 1], [0.32, 0.94], [0.45, 0.8], [0.58, 0.7], [1, 0]]), high: keyed([[0, 0], [0.18, 0.62], [0.32, 0.92], [0.45, 0.96], [0.58, 0.72], [1, 0.62]]) } as const;
