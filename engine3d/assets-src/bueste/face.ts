// Das Gesicht von Professor Polygon als Höhenkarte aus ebenen Facetten. Gebaut wird es hohl, gemalt wie ein gewölbter
// Kopf im Licht von links oben: Neigung, Schlagschatten und Kehlen sind an der gewölbten Form gerechnet. Daraus
// entsteht die Täuschung, sein Blick folgt jedem (Kunststück 3).
import type { V2, V3 } from "../kit/index.ts";

/** x nach rechts, y ab Mitte der Form, Höhe über der Platte, in Zentimetern. Nur die rechte Hälfte. */
const HALF: Record<string, V3> = {
  // Umriss, liegt in der Platte. h1 bis h4 sind die Haarbüschel über den Ohren
  a0: [0, 43.5, 0], a1: [10, 42, 0], a2: [17.2, 35.6, 0], a3: [20.4, 28.4, 0], h1: [24.2, 27.4, 0], h2: [23.6, 22.6, 0], h3: [27, 20.4, 0], h4: [23.4, 14.2, 0],
  e1: [25.2, 12.6, 0], e2: [25.4, 5, 0], e3: [20.8, -1.5, 0], j1: [18.8, -8, 0], j2: [13.8, -16.5, 0], n1: [11.4, -20, 0], n2: [11.8, -26, 0],
  s1: [16, -28.6, 0], s2: [24.6, -32.6, 0], s3: [23.6, -41, 0], b1: [10, -41, 0], b0: [0, -41, 0],
  // Schädel und Stirn
  c0: [0, 38.5, 11], c1: [9.5, 36.5, 10], c2: [15.2, 30.4, 8.5], f0: [0, 29.5, 18.5], f1: [8, 28, 17.6], f2: [14.8, 22, 12.6], ha: [20.4, 22.6, 6.5], hb: [21.2, 16.4, 6],
  // Brauen: innen tief, das macht ihn beleidigt
  g0: [0, 17.8, 20], bi: [2.7, 16.2, 23.4], bm: [9.2, 19.8, 23], bo: [16, 17, 15], t1: [18.6, 13, 8.5],
  // Auge: schweres Lid, darunter Augapfel mit Pupille, dann die Wange
  si: [3.4, 12, 16.8], lu: [9.2, 15.6, 17.8], so: [15, 11.8, 12.8], l1: [6.4, 12.6, 19.4], l2: [11.8, 12.4, 18.6], t2: [6.6, 12.1, 18], t3: [8, 12.05, 18.1], t4: [10.4, 12, 18], t5: [11.7, 11.9, 17.4],
  pu: [9.2, 9.9, 18.2], u1: [6.6, 9.9, 17.6], u2: [11.8, 9.8, 16.9],
  ca: [11.4, 5.4, 20.2], cb: [17.5, 5.2, 11], cc: [11.4, -5.6, 17.6], cd: [15.8, -6.2, 9.8], e0: [21.6, 5, 4.5],
  // Nase mit drei Ecken, daneben die Falte zum Mundwinkel
  nb: [0, 14.2, 20.6], nc: [2.9, 8, 17.8], nt: [0, 1.2, 31], nw: [5.2, -1, 19.8], nd: [0, -2.4, 20.4], fi: [7, -5.8, 17.4], fo: [8.8, -4.2, 19.6],
  // Schmaler Mund, die Winkel hängen, das Kinn schiebt sich vor
  mu: [0, -7, 21.4], m1: [3.4, -7.4, 20.6], ml: [0, -8.2, 20], mc: [7.6, -11.6, 16.2], mb: [0, -9.4, 22.2], m2: [3.8, -10.2, 20.8], mg: [0, -12.6, 18.6],
  ch: [0, -17, 25.4], cs: [5.2, -16.4, 22.8], cu: [0, -22.4, 17.5], cv: [6, -21.4, 15.2], cj: [11.8, -14.8, 13.6],
  // Hals, Fliege, Hemd, Revers
  kc: [0, -25, 8], k1: [7, -23.6, 6.2], kd: [0, -28.4, 8.5], k2: [9.4, -27.2, 4], q3: [0, -29.2, 15.6], q1: [1.8, -29.6, 15.2], q0: [0, -31.3, 17], q2: [1.8, -33, 15.2], q4: [0, -33.4, 15.4],
  w1: [8.6, -28.8, 12.6], w0: [5, -31.4, 15.8], w2: [8.8, -34.4, 12.6], r1: [12.6, -29.2, 9.5], r2: [12, -35.2, 12.4], p2: [19.4, -34.6, 7.5], v0: [5.4, -38.8, 11.8], p3: [13, -38.4, 11.6], p0: [0, -39, 13],
};

/** Facetten der rechten Hälfte. Die Reihenfolge der Ecken ist gleich, `facets` dreht sie zum Betrachter. */
const FACETS = `
c0 a0 a1|c0 a1 c1|c1 a1 a2|c1 a2 c2|c2 a2 a3|f0 c0 c1|f0 c1 f1|f1 c1 c2|f1 c2 f2|f2 c2 a3|g0 f0 f1|g0 f1 bi|bi f1 bm|bm f1 f2|bm f2 bo|bo f2 t1
f2 a3 ha|a3 h1 ha|h1 h2 ha|h2 h3 hb|h2 hb ha|h3 h4 hb|f2 ha hb|f2 hb t1|hb h4 t1
nb g0 bi|nb bi si|si bi lu|bi bm lu|lu bm bo|lu bo so|bo t1 so|si lu l1|l1 lu l2|l2 lu so|si l1 t2|l1 t3 t2|l1 l2 t3|t3 l2 t4|l2 t5 t4|l2 so t5
si t2 u1|t2 t3 u1|t3 pu u1|t3 t4 pu|t4 u2 pu|t4 t5 u2|t5 so u2|nc si u1|nc u1 ca|u1 pu ca|pu u2 ca|u2 so ca|so cb ca|so t1 cb|t1 h4 cb
h4 e1 e0|e1 e2 e0|e2 e3 e0|h4 e0 cb|e0 e3 cb|nb si nc|nb nc nt|nc nw nt|nt nw nd|nc nw ca|nw fo ca|fo cc ca|ca cc cd|ca cd cb|cb cd j1|cb j1 e3
nd mu m1|nd m1 nw|nw m1 fi|m1 mc fi|nw fi fo|fi mc fo|fo mc cc|mu ml m1|m1 ml mc|ml mb m2|ml m2 mc|mb mg m2|m2 mg mc|mg ch cs|mg cs mc|mc cs cj|mc cj cc|cc cj cd|cd cj j1|cj j2 j1
ch cu cv|ch cv cs|cs cv cj|cj cv j2|cu kc cv|cv kc k1|cv k1 n1|cv n1 j2|k1 kc kd|k1 kd k2|k1 k2 n2|k1 n2 n1
kd q3 q1|kd q1 w1|kd w1 k2|q3 q0 q1|q1 q0 q2|q0 q4 q2|q1 w0 w1|q1 q2 w0|q2 w2 w0|w0 w2 w1|k2 w1 r1|k2 r1 n2|n2 r1 s1|w1 w2 r2|w1 r2 r1|r1 r2 p2|r1 p2 s1|s1 p2 s2
q4 p0 v0|q4 v0 q2|q2 v0 w2|w2 v0 r2|r2 v0 p3|r2 p3 p2|p0 b0 b1|p0 b1 v0|v0 b1 p3|p3 b1 s3|p3 s3 p2|p2 s3 s2`
  .trim().split(/[|\n]/).map((f) => f.split(" "));
/** Grundton je Facette: Pupille, Fliege und Rock sind dunkler als der Stein. */
const toneOf = (f: string[]): number => (f.join(" ") === "t3 t4 pu" ? 0.12 : f.every((p) => /^(q\d|w\d|kd)$/.test(p)) ? 0.34 : f.some((p) => /^(r1|r2|p2|p3)$/.test(p)) ? 0.62 : 1);

const OUTLINE = "a0 a1 a2 a3 h1 h2 h3 h4 e1 e2 e3 j1 j2 n1 n2 s1 s2 s3 b1 b0".split(" ");

/** Abweichungen der linken Seite: eine Braue hochgezogen, der Mundwinkel hängt. Punkte auf der Mitte gibt es nur einmal. */
const LEFT: Record<string, V3> = { bm: [-9.4, 21.8, 22.6], bi: [-2.9, 17, 23], bo: [-16.2, 18.6, 14.8], lu: [-9.2, 16.4, 17.6], mc: [-7.2, -12.4, 15.8], m2: [-3.8, -10.8, 20.6], h1: [-23.4, 29, 0], h3: [-27, 18.8, 0], a3: [-20.2, 29.6, 0] };

const cm = ([x, y, z]: V3): V3 => [x / 100, y / 100, z / 100];
const right = (name: string): V3 => cm(HALF[name]!);
const left = (name: string): V3 => (HALF[name]![0] === 0 ? right(name) : cm(LEFT[name] ?? [-HALF[name]![0], HALF[name]![1], HALF[name]![2]]));

/** Alle Facetten der gewölbten Form, von vorn gegen den Uhrzeigersinn. */
export const facets: [V3, V3, V3][] = [right, left].flatMap((side) => FACETS.map((f): [V3, V3, V3] => {
  const [a, b, c] = f.map(side) as [V3, V3, V3], turn = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  return turn > 0 ? [a, b, c] : [a, c, b];
}));
/** Anteil der Grundfarbe je Facette, gleiche Reihenfolge. */
export const albedo: number[] = [0, 1].flatMap(() => FACETS.map(toneOf));
/** Rand der Öffnung in der Platte, gegen den Uhrzeigersinn. */
export const outline: V2[] = [...OUTLINE.map(left), ...OUTLINE.slice(1, -1).reverse().map(right)].map(([x, y]): V2 => [x, y]);

const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: V3): V3 => { const l = Math.sqrt(dot(a, a)); return [a[0] / l, a[1] / l, a[2] / l]; };

/** Trifft der Strahl die gewölbte Form auf seinen ersten `far` Metern? */
function hits(from: V3, to: V3, far: number): boolean {
  for (const [a, b, c] of facets) {
    const u = sub(b, a), v = sub(c, a), p = cross(to, v), det = dot(u, p);
    if (Math.abs(det) < 1e-12) continue;
    const t = sub(from, a), s = dot(t, p) / det;
    if (s < 0 || s > 1) continue;
    const q = cross(t, u), r = dot(to, q) / det, d = dot(v, q) / det;
    if (r >= 0 && s + r <= 1 && d > 1e-4 && d < far) return true;
  }
  return false;
}

const LIGHT = unit([-0.5, 0.66, 0.62]), SIDE = unit(cross(LIGHT, [0, 0, 1])), OVER = cross(LIGHT, SIDE), GOLDEN = Math.PI * (3 - Math.sqrt(5));

/** Helligkeit 0 bis 1 an einem Punkt der gewölbten Form: weiches Hauptlicht mit Schatten, Himmelslicht mit Kehlen. */
export function light(p: V3, n: V3): number {
  const from: V3 = [p[0] + n[0] * 8e-4, p[1] + n[1] * 8e-4, p[2] + n[2] * 8e-4], lambert = Math.max(0, dot(n, LIGHT));
  let sun = 0, sky = 0, total = 0;
  for (let i = 0; i < 24 && lambert > 0; i++) {
    const r = 0.13 * Math.sqrt((i + 0.5) / 24), a = i * GOLDEN, d = unit([0, 1, 2].map((k) => LIGHT[k]! + SIDE[k]! * r * Math.cos(a) + OVER[k]! * r * Math.sin(a)) as unknown as V3);
    if (dot(d, n) > 0 && !hits(from, d, 1)) sun += 1 / 24;
  }
  for (let i = 0; i < 72; i++) {
    const h = 1 - (2 * (i + 0.5)) / 72, a = i * GOLDEN, r = Math.sqrt(1 - h * h), d: V3 = [r * Math.cos(a), h, r * Math.sin(a)], c = dot(d, n);
    if (c <= 0) continue;
    // Von oben kommt mehr als von unten, von der Platte her nichts
    const w = c * (0.55 + 0.45 * h) * (d[2] > 0 ? 1 : 0.25);
    total += c;
    if (!hits(from, d, 0.3)) sky += w;
  }
  return 0.95 * lambert * sun + 0.3 * (sky / Math.max(1e-6, total));
}
