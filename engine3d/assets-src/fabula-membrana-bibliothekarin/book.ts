// Was Fabula bei sich trägt: das aufgeschlagene Buch mit gewölbten Seiten, Zeilen und Leseband, und die Feder, die im Dutt steckt.
import type { Vector3 } from "three";
import { Net } from "../kit/figur/mesh.ts";
import { noise3, rng } from "../kit/figur/random.ts";
import { keyed, mix, smooth, v3, type RGB } from "../kit/figur/shape.ts";

/** Mitte des Rückens in der Bindehaltung, halbe Breite und halbe Höhe des Deckels. Die Seiten blicken nach +z. */
const X = -0.125, Y = 0.7435, WIDE = 0.064, TALL = 0.0765, BACK = 0.0245;
/** Höhe des Papiers über dem Deckel: steil aus dem Falz, dann flach zum Schnitt hin abfallend. `s` 0 am Falz, 1 am Schnitt */
const swell = keyed([[0, 0.0015], [0.06, 0.0075], [0.16, 0.0122], [0.34, 0.0135], [0.7, 0.0105], [1, 0.0075]]), tilt = (s: number) => BACK + 0.0055 * s;
const pageAt = (half: number, s: number, h: number, up = 0): Vector3 => v3(X + half * s * (WIDE - 0.0055), Y + h * (TALL - 0.0045), tilt(s) + swell(s) + up);
/** So weit steht die lose Seite über dem Papier. `v` 0 oben, 1 unten */
const loose = (half: number, s: number, v: number) => (half > 0 ? 0.0085 : 0.003) * smooth(0.25, 1, s) ** 1.5 * (0.75 + 0.35 * v);
/** Oberste Seite an einem Ort des Buchs in der Bindehaltung, `undefined` daneben */
export function pageTop(x: number, y: number): number | undefined {
  const half = x > X ? 1 : -1, s = Math.abs(x - X) / (WIDE - 0.0055), h = (y - Y) / (TALL - 0.0045);
  return s > 1 || Math.abs(h) > 1 ? undefined : pageAt(half, s, h, 0.0013 + loose(half, s, (1 - h) / 2)).z;
}
export function buildBook(paint: { leather: RGB; paper: RGB; ink: RGB; ribbon: RGB }): Net[] {
  const cover = new Net("einband", paint.leather), paper = new Net("papier", paint.paper), ink = new Net("dunkel", paint.ink), next = rng(12);
  for (const half of [-1, 1]) {
    const at = (u: number) => (half > 0 ? u : 1 - u), flip = half < 0;
    cover.cloth(8, 10, (u, v) => { const s = at(u); return v3(X + half * mix(0.006, WIDE, s), Y + (1 - 2 * v) * TALL, tilt(s) - 0.0004); }, { thick: 0.0032, open: "ous" });
    paper.grid(16, 6, (u, v) => { const s = at(u); return pageAt(half, s, 1 - 2 * v, 0.0004 * noise3(s * 6, v * 5, half)); });
    // Schnitt: Kopf, Fuß und Außenkante, leicht geriffelt von den Lagen
    const lip = (a: Vector3, drop: number, s: number) => a.setZ(mix(a.z, tilt(s), drop));
    for (const h of [1, -1]) paper.grid(12, 3, (u, v) => { const s = u; return lip(pageAt(half, s, h), v, s).add(v3(0, h * 0.0006 * Math.sin(v * 9), 0)); }, { flip: (h > 0) === (half > 0) });
    paper.grid(8, 3, (u, v) => lip(pageAt(half, 1, 1 - 2 * u), v, 1).add(v3(half * 0.0007 * Math.sin(v * 9), 0, 0)), { flip });
    // Eine Seite steht ein wenig auf
    paper.cloth(10, 4, (u, v) => { const s = at(u) * 0.97; return pageAt(half, s, 1 - 2 * v, 0.0008 + loose(half, s, v)); }, { thick: 0.0005, open: "s" });
    for (let i = 0; i < 9; i++) {
      const h = 0.76 - i * 0.178, last = i === 5 ? 0.55 : 0.86 + 0.04 * next(), first = half > 0 && i < 2 ? 0.36 : 0.15, up = 0.0012;
      ink.grid(8, 1, (u, v) => { const s = half > 0 ? mix(first, last, u) : mix(last, first, u), y = h - 0.036 * v; return pageAt(half, s * 0.97, y, up + loose(half, s * 0.97, (1 - y) / 2)); });
    }
  }
  // Rücken mit drei Bünden
  cover.cloth(8, 26, (u, v) => { const a = (u - 0.5) * 2, bump = [0.22, 0.5, 0.78].reduce((m, k) => m + Math.exp(-(((v - k) / 0.022) ** 2)), 0); return v3(X + a * 0.0085, Y + (1 - 2 * v) * TALL, BACK - 0.0022 - (1 - a * a) * (0.0034 + 0.0016 * bump)); }, { thick: 0.0018, open: "ous" });
  cover.cloth(2, 14, (u, v) => v3(X + 0.004 + (u - 0.5) * 0.0042 + 0.004 * Math.sin(v * 4), Y - TALL + 0.012 - 0.052 * v, BACK + 0.0035 - 0.004 * smooth(0, 0.4, v) + 0.003 * Math.sin(v * 5)), { thick: 0.0007, open: "us" }, );
  return [cover, paper, ink];
}

/** Kiel und Spitze der Feder wie im Entwurf: Sie steckt schräg im Dutt und schaut rechts oben heraus. */
const FROM = v3(-0.047, 1.468, -0.036), TO = v3(0.118, 1.5925, -0.062);
export function buildQuill(paint: { vane: RGB }): Net[] {
  const net = new Net("feder", paint.vane), quill = new Net("kiel", paint.vane), go = TO.clone().sub(FROM), side = v3(0, 0, 1).cross(go).normalize(), next = rng(3), bow = (t: number) => 0.01 * smooth(0.42, 1, t) ** 1.6;
  const shaft = (t: number) => FROM.clone().addScaledVector(go, t).addScaledVector(side, bow(t));
  quill.tube(26, 6, shaft, (t) => mix(0.0018, 0.0007, smooth(0.3, 1, t)));
  // Fahne: zwei Seiten aus Ästen, die an drei Stellen auseinanderklaffen. Vorn schmaler als hinten.
  for (const s of [-1, 1]) {
    const gaps = [0.2, 0.47, 0.72].map((g) => g + (next() - 0.5) * 0.14), full = s > 0 ? 0.0125 : 0.0095;
    const wide = keyed([[0, 0.0012], [0.1, 0.0052], [0.34, full], [0.62, full * 0.94], [0.86, full * 0.55], [1, 0.0008]]);
    for (const flip of [false, true]) net.grid(3, 54, (u, v) => {
      const a = s > 0 ? u : 1 - u, t = mix(0.43, 1, v), torn = gaps.reduce((m, g) => m * (1 - 0.75 * Math.exp(-(((v - g) / 0.02) ** 2))), 1), rag = 1 + 0.07 * Math.sin(v * 190) * a;
      const w = wide(v) * a * torn * rag; return shaft(Math.min(1, t + a * 0.055 * (1 - v ** 4))).addScaledVector(side, s * w).add(v3(0, 0, -0.0035 * a * a + 0.0008));
    }, { flip });
  }
  return [net, quill];
}
