// Talar: Vorder- und Rückenteil mit Schulternaht und Passe, vorn offener Schoß in ruhigen Rohrfalten, Saum mit Dicke, Futter.
import type { Vector3 } from "three";
import { noise3 } from "../kit/figur/random.ts";
import { clamp, keyed, mix, smooth, v3, type Surface } from "../kit/figur/shape.ts";
import type { Sewing } from "./sewing.ts";
import { armhole, BELT, bodiceFolds, edgeAt, fallAt, groove, HEM, mirrored, onTrunk, outward, oval, overThigh, pipe, PIT, RAD, TIP } from "./cut.ts";

/** Dichter an den Rändern, damit Nähte und Kanten rund sind */
const eased = (u: number, share = 0.35): number => u - (share * Math.sin(2 * Math.PI * u)) / (2 * Math.PI);
const LOW = BELT.low + 0.006;

/** Seitennaht von der Achsel bis unter den Gürtel */
const sideSeam = (t: number) => v3(mix(PIT.x, 0.0995, t), mix(PIT.y, LOW, t), PIT.z);

/** Am Armloch taucht der Rumpf unter die Kappnaht des Ärmels, oben tiefer als in der Achsel: Dort klaffte die Naht sonst beim Winken. */
const sunk = (d: number, v: number): number => -mix(0.002, 0.0034, smooth(0.24, 0.1, v)) * smooth(0.012, 0.004, d);
/** Die Schulternaht liegt glatt übereinander: Eine Rille stünde dort so steil, dass sie als schwarzer Schlitz läse. */
const LAPPED = 0.01;
/** Anteil der Bahn, der unter der Nachbarbahn liegt */
const UNDER = 0.035;
/** Vorderteil rechts: links die vordere Kante, rechts Armloch und Seitennaht, oben die Schulternaht */
const frontAt: Surface = (a, w) => {
  // Oben und an der Seite greift die Bahn unter den Rücken, damit die Naht in keiner Haltung aufklafft
  const over = Math.max(0, UNDER - w) / UNDER, v = Math.max(0, w - UNDER) / (1 - UNDER), beside = Math.max(0, a - 1 + UNDER) / UNDER, u = eased(Math.min(1, a / (1 - UNDER))), left = edgeAt(v), arm = 0.4, right = v < arm ? armhole(0.25 - 0.5 * (v / arm)) : sideSeam((v - arm) / (1 - arm));
  const guide = left.clone().lerp(right, u), bow = Math.sin(Math.PI * u) * smooth(0, 0.3, v);
  // Zwischen Kante und Seite läuft die Bahn um den Rumpf, nicht quer hindurch
  guide.z += bow * 0.024;
  const low = smooth(arm, arm + 0.07, v);
  guide.z -= 0.009 * over + 0.009 * beside * low; guide.x -= 0.004 * beside * (1 - low);
  return dressed(guide, Math.min(v * 0.33 + LAPPED, mix(1, (1 - u) * 0.09 + 0.004, low)), sunk((1 - u) * 0.09, v) * (1 - low) - 0.0006 * smooth(0, 0.5, over) - 0.002 * smooth(0, 0.5, beside * low));
};
const backAt: Surface = (a, v) => {
  const u = eased(a), arm = 0.36, side = (sign: number) => { const p = v < arm ? armhole(0.25 + 0.5 * (v / arm)) : sideSeam((v - arm) / (1 - arm)); return p.setX(p.x * sign); };
  const right = side(1), left = side(-1), x = 1 - 2 * u, guide = right.clone().lerp(left, u);
  // Oben folgt die Bahn der Schulternaht und dem Halsausschnitt
  const top = Math.abs(x) > 0.44 ? v3(x * TIP.x, mix(1.4895, TIP.y, (Math.abs(x) - 0.44) / 0.56), mix(-0.012, TIP.z, (Math.abs(x) - 0.44) / 0.56)) : v3(x * TIP.x, 1.4895, -0.012 - 0.036 * Math.sqrt(Math.max(0, 1 - (x / 0.44) ** 2)));
  guide.z -= 0.075 * (1 - x * x) * smooth(0, 0.35, v);
  const p = top.lerp(guide, smooth(0, 0.42, v));
  return dressed(p, Math.min(v * 0.33 + LAPPED, mix(1, (1 - Math.abs(x)) * 0.1, smooth(arm, arm + 0.07, v))), sunk((1 - Math.abs(x)) * 0.1, v) * smooth(arm + 0.07, arm, v));
};
/** Legt einen Punkt auf den Rumpf und gibt ihm Falten. `seam`: Abstand zur nächsten Naht, `lift`: Meter nach außen */
function dressed(guide: Vector3, seam: number, lift = 0): Vector3 {
  const p = onTrunk(guide), n = outward(p);
  return p.addScaledVector(n, bodiceFolds(p) + groove(seam) + lift + 0.0009 * noise3(p.x * 26, p.y * 15, p.z * 26));
}

const wide = keyed([[HEM, 0.13], [0.3, 0.127], [0.45, 0.125], [0.6, 0.1245], [0.75, 0.1255], [0.9, 0.1265], [1, 0.1235], [1.08, 0.1155], [1.13, 0.1065], [1.165, 0.1], [1.18, 0.0985]]);
const fore = keyed([[HEM, 0.113], [0.3, 0.109], [0.45, 0.104], [0.6, 0.0995], [0.75, 0.096], [0.9, 0.092], [1, 0.089], [1.1, 0.0845], [1.165, 0.0805], [1.18, 0.08]]);
const rear = keyed([[HEM, 0.125], [0.3, 0.119], [0.45, 0.113], [0.6, 0.107], [0.75, 0.102], [0.9, 0.0965], [1, 0.0935], [1.1, 0.0905], [1.165, 0.0845], [1.18, 0.083]]);
/** Rücken der Falten rechts, Grad von vorn. Ungleich weit, die Seite bleibt ruhig. */
const RIDGES = [-32, 6, 42, 82, 114, 149, 180], WEIGHT = [0.55, 1.05, 1.3, 0.95, 1, 1.2, 1.1];
/** So weit greift die vordere Kante über die Mitte, in Metern. In den Haltungen des Spiels öffnet sich der Schoß, erst dann hängt er richtig. */
const across = keyed([[HEM, 0.072], [0.3, 0.07], [0.45, 0.063], [0.56, 0.05], [0.7, 0.028], [0.8, 0.02], [0.95, 0.014], [1.08, 0.002], [1.18, 0.004]]);
const amount = keyed([[HEM, 0.0285], [0.35, 0.026], [0.6, 0.0215], [0.8, 0.017], [1, 0.0115], [1.1, 0.0075], [1.18, 0.0048]]);
/**
 * Täler der Falten ab der zweiten, in Grad, und die Spalte des Netzes, die darin von oben bis unten läuft. Liefe ein enges Tal quer über die
 * Spalten, bekäme es beim Gehen am Knie Zähne. Gerade Zahlen, denn das Futter hat nur jede zweite Spalte.
 */
const COLS = 150, VALLEYS = [24, 62, 98, 131.5, 164.5], LINES = [38, 66, 92, 116, 138];
/** Stelle im Faltenwurf, `a` 0 vordere Kante bei `first` Grad, 1 hintere Mitte bei `last` */
function columnAt(a: number, first: number, last: number): number {
  const at = [0, ...LINES, COLS], to = [first, ...VALLEYS, last], x = a * COLS, i = clamp(at.findIndex((c) => c > x) - 1, 0, VALLEYS.length);
  return x >= COLS ? last : mix(to[i]!, to[i + 1]!, (x - at[i]!) / (at[i + 1]! - at[i]!));
}
/** Schoß rechts: `u` 0 vordere Kante, 1 hintere Mitte, `v` 0 unter dem Gürtel, 1 am Saum */
const skirtAt = (phase: number): Surface => (a, v) => {
  const drop = v ** 0.92, high = mix(1.176, HEM, drop), reach = -across(high) / fore(high), sway = 0.0085 * Math.sin(high * 9.5 + phase) * smooth(1.05, 0.6, high), from = reach + sway / 0.1, lean = 2.4 * smooth(1.1, 0.5, high), wavy = (x: number) => lean * Math.sin(high * 5.2 + x * 2);
  // Erst die Stelle im Faltenwurf, dann der Winkel dazu: `wavy` ist flach, drei Schritte genügen
  const deg = columnAt(a, from / RAD + wavy(from), 180 + wavy(Math.PI)), turn = [0, 1, 2, 3].reduce((x) => (deg - wavy(x)) * RAD, deg * RAD);
  const s = Math.sin(turn), c = Math.cos(turn), r = oval(turn, wide(high), c > 0 ? fore(high) : rear(high)), t = fallAt(deg, RIDGES), k = clamp(Math.floor(t), 0, RIDGES.length - 2), strong = mix(WEIGHT[k]!, WEIGHT[k + 1]!, clamp(t - k)), deep = amount(high) * strong;
  // Die vordere Kante rollt weich nach innen, statt als Brett zu stehen
  const edge = (turn - from) * 0.11, roll = -0.016 * Math.exp(-((edge / 0.018) ** 2)) * smooth(1.12, 0.7, high) + 0.006 * Math.exp(-(((edge - 0.033) / 0.016) ** 2)) * smooth(1.1, 0.6, high);
  const hem = Math.max(0, high - HEM), stitch = groove(hem - 0.03) * 0.8 + 0.0011 * smooth(0.0305, 0.0285, hem), wild = 0.0016 * noise3(s * 6, high * 5, c * 6) * smooth(1.12, 0.8, high);
  const out = r + deep * (pipe(t) + 0.12) + roll + stitch + wild;
  // Die Ketten drehen den Schoß im Stand um 7 bis 8 Grad auf. Was dort am Schenkel hängt, dreht nicht mit und steht deshalb schon so.
  const over = overThigh(turn / RAD, high) * (1.1565 - high);
  return v3(s * out + over * 0.13, high + (0.0035 * pipe(t) + 0.009 * Math.exp(-((edge / 0.045) ** 2))) * drop ** 3, c * out + over * 0.13);
};

/** So weit liegt die Innenseite des Rumpfs unter dem Stoff, in Metern. Das Hemd liegt 7,5 mm tiefer. */
const INSIDE = 0.0024, /** Mitte des Armlochs, etwas weiter innen */ LID = v3(0.098, 1.418, -0.003);
/** Felder je Hälfte des Schoßes längs, quer sind es `COLS` */
const ROWS = 52;
export function buildRobe({ cloth, lining, start }: Sewing): void {
  start("bodice");
  for (const at of [frontAt, mirrored(frontAt)]) cloth.grid(30, 54, at);
  cloth.grid(64, 54, backAt);
  // Innenseite, so weit man von der Seite zwischen Hemd und Besatz und hinten in den Kragen sieht. Sonst schaute dort der Raum durch.
  const inner = (at: Surface): Surface => (a, v) => { const p = at(a, v); return p.addScaledVector(outward(p), -mix(0.0006, INSIDE, smooth(0, 0.05, Math.min(a, v)))); }, front = inner(frontAt);
  for (const at of [front, mirrored(front)]) lining.grid(14, 26, at, { flip: true });
  lining.grid(20, 8, (u, v) => inner(backAt)(u, v * 0.36), { flip: true });
  // Deckel im Armloch: Neben dem Kragen ginge der Blick sonst in den Ärmel und durch ihn hindurch
  const lid: Surface = (u, v) => armhole(u).lerp(LID, v * 0.97);
  for (const at of [lid, mirrored(lid)]) lining.grid(16, 2, at, { closed: true, flip: true });
  for (const [piece, at] of [["right", skirtAt(0.6)], ["left", mirrored(skirtAt(2.5))]] as const) {
    start(piece);
    const from = lining.count, cols = COLS / 2 + 1;
    cloth.cloth(COLS, ROWS, at, { thick: 0.0024, inside: lining, open: "us" });
    // Das Futter ist gröber. Hinter den Kanten hängt es freier, sonst träte es in den Tälern der Falten nach außen.
    const rows = (lining.count - from) / cols - 1;
    for (let k = from; k < lining.count; k++) { const i = (k - from) % cols, j = Math.floor((k - from) / cols), deep = 0.0045 * smooth(0, 3, Math.min(i, cols - 1 - i)) * smooth(0, 2, rows - j); for (const axis of [0, 1, 2]) lining.position[k * 3 + axis]! += deep * lining.normal[k * 3 + axis]!; }
  }
}
