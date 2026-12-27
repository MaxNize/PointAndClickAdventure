// Kapuze, zurückgeschlagen: Sie steigt aus dem Halsausschnitt auf, legt sich als weicher Kragen um den Hals und hängt hinten als Beutel mit
// offener Tasche. Beschrieben durch einen Querschnitt je Winkel um den Hals, von der Halsnaht innen über den Rand nach außen unten.
import type { Vector3 } from "three";
import { noise3 } from "../kit/figur/random.ts";
import { clamp, keyed, mix, smooth, v3, type Surface } from "../kit/figur/shape.ts";
import { groove, onTrunk, RAD, trunk } from "./cut.ts";
import type { Sewing } from "./sewing.ts";

const AXIS = v3(0, 0, -0.008);
/** Je Winkel (Grad von vorn) die Punkte des Querschnitts: Abstand vom Hals und Höhe in mm. Innen unten, innen, Rand, außen oben, außen, Bauch, unten. */
const CUTS: readonly (readonly [number, ...(readonly [number, number])[]])[] = [
  [0, [38, 1312], [44, 1331], [52, 1337], [60, 1332], [66, 1322], [67, 1311], [61, 1300]],
  [45, [38, 1322], [46, 1345], [55, 1351], [64, 1346], [71, 1336], [74, 1325], [69, 1314]],
  [90, [42, 1332], [56, 1358], [68, 1365], [80, 1361], [88, 1352], [92, 1341], [86, 1329]],
  [130, [48, 1322], [72, 1353], [88, 1359], [103, 1345], [110, 1315], [104, 1276], [86, 1262]],
  [158, [50, 1312], [82, 1348], [101, 1351], [116, 1328], [119, 1284], [106, 1237], [80, 1223]],
  [180, [50, 1308], [86, 1346], [106, 1347], [121, 1320], [122, 1270], [106, 1217], [76, 1203]],
];
const POINTS = CUTS[0]!.length - 1;
/** Kontrollpunkte als weiche Kurven über den Winkel, hinten und vorn laufen sie waagerecht aus */
const track = Array.from({ length: POINTS }, (_, k) => [0, 1].map((axis) => keyed(CUTS.map((c) => [c[0], (c[k + 1] as readonly [number, number])[axis]! / 1000] as const))));
/** Weiche Kurve durch die Kontrollpunkte (Catmull-Rom), `v` 0 innen, 1 außen unten */
function profile(deg: number, v: number): readonly [number, number] {
  const s = clamp(v) * (POINTS - 1), i = Math.min(POINTS - 2, Math.floor(s)), t = s - i, at = (k: number, axis: number) => track[clamp(k, 0, POINTS - 1)]![axis]!(deg);
  return [0, 1].map((axis) => { const [a, b, c, d] = [at(i - 1, axis), at(i, axis), at(i + 1, axis), at(i + 2, axis)]; return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t); }) as unknown as readonly [number, number];
}
/** So weit greifen die Enden vorn übereinander, Grad: das eine nach links, das andere darunter nach rechts */
const OVER = 17, UNDER = 20, SPAN = 360 + OVER + UNDER;
/** Glatte Form. `deg` läuft von vorn über +x nach hinten und weiter bis nach vorn. */
function plain(deg: number, v: number): Vector3 {
  // Zum Ende hin schließt sich der Querschnitt und taucht ab, wie eine umgeschlagene Ecke
  const from = deg + OVER, to = 360 + UNDER - deg, end = Math.min(from, to), lay = (from < 50 ? 0.0042 * smooth(52, 24, from) : 0) - (to < 50 ? 0.0012 * smooth(52, 24, to) : 0), shut = Math.sqrt(1 - (1 - clamp(end / 9)) ** 2), around = deg > 180 ? 360 - deg : Math.abs(deg);
  const [r0, y0] = profile(around, v), [rm, ym] = profile(around, 0.62), r = mix(rm - 0.004, r0, shut) + lay, y = mix(ym - 0.004, y0, shut) - 0.006 * smooth(26, 0, end), a = deg * RAD;
  return v3(AXIS.x + Math.sin(a) * r, y, AXIS.z + Math.cos(a) * r);
}
/** Falten: hinten zwei weite Bögen von Schulter zu Schulter, an der Seite laufen sie zum Hals zusammen */
function drape(deg: number, v: number): number {
  const back = smooth(70, 135, deg) * smooth(290, 225, deg), side = smooth(20, 62, deg) * smooth(340, 298, deg), lean = Math.sin((deg - 180) * RAD), wild = noise3(Math.sin(deg * RAD) * 2.4, v * 2.2, Math.cos(deg * RAD) * 2.4);
  const swag = 0.0052 * back * smooth(0.3, 0.5, v) * smooth(1, 0.8, v) * Math.cos((v * 2.35 + 0.1 * lean + 0.16 * wild) * 2 * Math.PI), gather = 0.0026 * side * (1 - 0.6 * back) * smooth(0.12, 0.3, v) * smooth(1, 0.75, v) * Math.cos((v * 2.1 + 0.55 * lean * smooth(180, 60, Math.min(deg, 360 - deg)) + 0.3) * 2 * Math.PI), inside = 0.003 * back * smooth(0.02, 0.12, v) * smooth(0.36, 0.2, v) * Math.cos(deg * 0.21 + v * 9);
  // Mittelnaht hinten, Saum am Rand
  const seam = groove((deg - 180) * RAD * 0.12) * smooth(0.36, 0.46, v) * 0.8, hem = groove((v - 0.52) * 0.12) * 0.7 * smooth(12, 30, deg) * smooth(348, 330, deg);
  return swag + gather + inside + seam + hem + 0.0012 * wild;
}
/** Kapuze, `u` von vorn rechtsherum bis vorn, `v` von der Halsnaht innen über den Rand nach außen unten */
export const hoodAt: Surface = (u, v) => {
  const deg = u * SPAN - OVER, p = plain(deg, v), e = 1.2, du = plain(deg + e, v).sub(plain(deg - e, v)), dv = plain(deg, Math.min(1, v + 0.02)).sub(plain(deg, Math.max(0, v - 0.02))), n = dv.cross(du).normalize();
  p.addScaledVector(n, drape(deg, v) * smooth(0, 10, Math.min(u, 1 - u) * SPAN));
  // Außen liegt sie auf Schulter und Rücken auf, nie darin
  const low = v > 0.5 ? trunk(p) : 1, rest = 0.0035 * smooth(1, 0.86, v) - 0.0045 * smooth(0.9, 1, v);
  return low < rest ? onTrunk(p, rest) : p;
};

/** Futter im hängenden Teil: Sonst sähe man von der Seite zwischen Kapuze und Rücken durch sie hindurch. */
const inner: Surface = (a, b) => {
  const u = mix(0.24, 0.76, a), v = mix(0.56, 0.99, b), e = 0.008, p = hoodAt(u, v), out = hoodAt(u, Math.min(1, v + e)).sub(hoodAt(u, v - e)).cross(hoodAt(u + e, v).sub(hoodAt(u - e, v))).normalize();
  return p.addScaledVector(out, -0.0022);
};
export function buildHood({ cloth, lining, start }: Sewing): void {
  start("hood");
  cloth.grid(150, 46, hoodAt); lining.grid(30, 9, inner, { flip: true });
}
