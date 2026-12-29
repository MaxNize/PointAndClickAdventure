// Was im Ausschnitt der Weste zu sehen ist: die Hemdbrust mit Leiste, der Kragen, der steht und fällt, und die Krawatte mit Knoten.
import type { Vector3 } from "three";
import { Net } from "../kit/figur/mesh.ts";
import { noise3 } from "../kit/figur/random.ts";
import { fold, keyed, mix, smooth, v3, type RGB } from "../kit/figur/shape.ts";
import { bell, onBody, panel, TAU, turnOfX } from "./body.ts";

/** Hemdbrust: nur so groß wie der Ausschnitt, ringsum schiebt sie sich unter die Weste */
export function buildFront(paint: RGB): Net {
  const net = new Net("hemdbrust", paint);
  panel(net, [36, 30], (u, v) => {
    const y = mix(1.2195, 1.098, v), half = mix(0.033, 0.024, v), x = (u * 2 - 1) * Math.min(half, 0.98 * 0.0365 + 0.6 * (1.2195 - y)), turn = turnOfX(x, y), wild = noise3(x * 60, y * 40, 5);
    const placket = 0.0011 * smooth(0.0095, 0.0085, Math.abs(x)), pull = 0.0015 * smooth(0.008, 0.016, Math.abs(x)) * fold(y * 130 + Math.abs(x) * 95 + wild);
    return onBody(turn, y, -0.0036 + placket + pull + 0.0005 * wild);
  }, { thick: 0.0014, open: "o", anchor: 18 });
  return net;
}

/** Halsring: Der Hals neigt sich nach vorn, der Kragen geht mit. Mitte in z und halbe Weiten je Höhe */
const mid = keyed([[1.196, 0.001], [1.212, 0.004], [1.23, 0.0078]]), broad = keyed([[1.196, 0.0305], [1.212, 0.0287], [1.23, 0.0278]]), deep = keyed([[1.196, 0.03], [1.212, 0.0292], [1.23, 0.0284]]);
const neck = (turn: number, y: number, out: number): Vector3 => v3(Math.sin(turn) * (broad(y) + out), y, mid(y) + Math.cos(turn) * (deep(y) + out));
/** Wie weit der Kragen vorn offen steht, auf jeder Seite */
const GAP = 0.13, near = (turn: number) => Math.min(turn, TAU - turn);
/** Oberkante des Stegs: hinten hoch, vorn tiefer unter dem Kinn */
const crest = (turn: number) => 1.2305 - 0.0105 * smooth(1.9, 0.25, near(turn));
/** Kragen: innen der Steg, oben ein runder Umbruch, außen fällt das Blatt und läuft vorn in zwei Spitzen aus */
export function buildCollar(paint: RGB): Net {
  const net = new Net("kragen", paint), STAND = 0.33, LEAF = 0.53, ROLL = 0.0027;
  panel(net, [76, 30], (u, v) => {
    const turn = mix(GAP, TAU - GAP, u), side = near(turn), top = crest(turn), wild = noise3(Math.sin(turn) * 4, v * 2, Math.cos(turn) * 4);
    if (v <= STAND) { const k = v / STAND; return neck(turn, mix(1.199, top - ROLL, k), 0.0006 + 0.0012 * smooth(0.5, 1, k)); }
    if (v <= LEAF) { const a = ((v - STAND) / (LEAF - STAND)) * Math.PI; return neck(turn, top - ROLL * (1 - Math.sin(a)), 0.0018 + ROLL * (1 - Math.cos(a))); }
    // Vorn am längsten, die Kante läuft schräg nach außen in eine Spitze, nach hinten wird das Blatt schmal
    const k = (v - LEAF) / (1 - LEAF), tip = Math.max(0, 1 - (side - GAP) / 0.82) ** 1.6, fall = mix(0.0192, 0.0375, tip), y = top - ROLL - (fall - ROLL) * k ** 1.06 + 0.0006 * wild * smooth(0, 0.3, k), swing = turn + Math.sign(Math.PI - turn) * 0.36 * tip * k;
    // Das Blatt legt sich auf Schulter und Brust, statt hineinzufallen
    const hang = neck(swing, Math.max(y, 1.2), 0.0018 + 2 * ROLL + 0.0024 * k), rest = onBody(swing, y, 0.0052 + 0.0009 * smooth(1.2, 1.9, side) - 0.0014 * tip * k + 0.0012 * bell(k, 0.5, 0.3) * tip);
    return hang.lerp(rest, smooth(0, 0.35, k) * smooth(-0.003, 0.003, Math.hypot(rest.x, rest.z) - Math.hypot(hang.x, hang.z))).setY(y);
  }, { thick: 0.0017, open: "us", anchor: 38 });
  return net;
}

/** Krawatte: Knoten mit Falten, darunter das Blatt mit Grübchen und leichter Wölbung. Sie liegt über der Weste wie im Entwurf */
export function buildTie(paint: RGB): Net[] {
  const net = new Net("krawatte", paint), knot = v3(0, 1.1985, 0.0465), chest = (y: number) => onBody(0, y, 0).z;
  net.grid(22, 14, (u, v) => {
    const a = u * TAU, w = keyed([[0, 0.0062], [0.12, 0.0084], [0.4, 0.0086], [0.85, 0.006], [1, 0.0042]])(v), y = mix(0.0092, -0.0095, v), pinch = 1 + 0.09 * fold(a * 1.5 + v * 5) * smooth(0, 0.2, v), cap = Math.sin(Math.min(1, v * 7, (1 - v) * 7) * Math.PI * 0.5) ** 0.5;
    return knot.clone().add(v3(Math.sin(a) * w * cap * pinch, y - 0.002 * Math.sin(a) * smooth(0, 1, v), Math.cos(a) * w * 0.66 * cap * pinch + 0.004 * v));
  }, { closed: true });
  // Das Blatt: aus dem Knoten gerafft, zur Spitze breiter, unten ein stumpfes V
  const half = keyed([[0, 0.0042], [0.1, 0.0058], [0.5, 0.0094], [0.86, 0.0124], [1, 0.0118]]), low = 1.0958, high = 1.1915;
  panel(net, [18, 44], (u, v) => {
    const w = u * 2 - 1, wide = half(v), drop = 0.0118 * smooth(0.8, 1, v) * (1 - Math.abs(w)), y = mix(high, low + 0.0118, v) - drop, x = w * wide + 0.0011 * Math.sin(v * 5) * v;
    const dimple = -0.0034 * bell(w, 0, 0.34) * bell(v, 0.05, 0.14), bulge = 0.0034 * (1 - w * w) * smooth(0, 0.12, v) + 0.0012 * Math.sin(v * 7 + 0.6), crease = 0.0008 * fold(w * 3 + v * 6) * smooth(0.5, 0.05, v);
    return v3(x, y, chest(y) + mix(0.0012, 0.0034, smooth(1.178, 1.135, y)) + bulge + dimple + crease + 0.0028 * bell(y, 1.118, 0.014));
  }, { thick: 0.0021, open: "us", anchor: 9 });
  // Schlaufe hinter dem Knoten: das Band, das unter dem Kragen verschwindet
  const band = new Net("krawattenband", paint);
  for (const s of [-1, 1]) band.cloth(8, 3, (u, v) => { const k = s > 0 ? u : 1 - u, turn = s * mix(0.05, 0.62, k), y = 1.2055 - 0.009 * v + 0.002 * k; return neck(turn, y, 0.0034 + 0.006 * (1 - k)); }, { thick: 0.0012, open: "ou" });
  return [net, band];
}
