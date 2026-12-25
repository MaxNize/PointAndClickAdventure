// Hose aus derbem Tuch: gerades Bein mit Kappnaht außen, Zugfalten aus dem Schritt, Knick am Knie, Stauchfalten über dem Schuh,
// umgenähter Saum und eine Gesäßtasche.
import type { Vector3 } from "three";
import { Net } from "../kit/figur/mesh.ts";
import { keyed, mix, smooth, v3, type FreshPart, type RGB } from "../kit/figur/shape.ts";
import { mirrored, PI, SIDES, type Bones, type Turned } from "./body.ts";
import { creased, seam, slub, spaced, type Crease } from "./folds.ts";

const HIP = 0.0642, TOP = 1.072, HEM = 0.052, CROTCH = 0.925;
/** Abstand von der Beinachse nach vorn, außen, hinten und innen */
const CUT = [
  [HEM, 0.0535, 0.0475, 0.0525, 0.0465], [0.1, 0.0515, 0.0465, 0.0505, 0.0455], [0.2, 0.049, 0.047, 0.0505, 0.0455], [0.33, 0.0482, 0.0486, 0.0532, 0.0462], [0.42, 0.0492, 0.049, 0.052, 0.0468], [0.5, 0.053, 0.0496, 0.0482, 0.0474], [0.555, 0.0555, 0.0505, 0.0476, 0.0482], [0.64, 0.055, 0.052, 0.0515, 0.0505],
  [0.75, 0.0575, 0.0542, 0.0575, 0.0555], [0.86, 0.0605, 0.0552, 0.0622, 0.061], [CROTCH, 0.063, 0.0545, 0.0668, 0.0642], [0.97, 0.0665, 0.0515, 0.0702, 0.066], [1.02, 0.0695, 0.0425, 0.0688, 0.066], [TOP, 0.076, 0.0345, 0.0655, 0.066],
] as const;
const [fore, outer, back, inner] = [1, 2, 3, 4].map((k) => keyed(CUT.map((r) => [r[0], r[k]!] as const))) as [(y: number) => number, (y: number) => number, (y: number) => number, (y: number) => number];
const ROUND = 0.32, leg = (q: number) => q * ROUND;
/** Falten eines Beins. Quer: 0 vorn, ein Viertel außen, die Hälfte hinten, drei Viertel innen */
const FOLDS: Record<Turned, readonly Crease[]> = {
  1: [[leg(-0.2), 0.93, leg(0.12), 0.985, 0.0075, 0.0034, 0.004], [leg(-0.21), 0.915, leg(0.08), 0.925, 0.0075, 0.0036, -0.004], [leg(-0.2), 0.9, leg(0.02), 0.862, 0.0085, 0.0032, -0.005], [leg(0.7), 0.925, leg(0.42), 0.91, 0.0085, 0.0046, -0.006], [leg(0.7), 0.905, leg(0.46), 0.868, 0.008, 0.0036, -0.004], [leg(0.3), 0.84, leg(0.22), 0.62, 0.0125, 0.003, 0.006],
    [leg(0.36), 0.572, leg(0.09), 0.602, 0.0082, 0.0044, 0.005], [leg(0.62), 0.548, leg(0.38), 0.54, 0.0066, 0.0058, 0.003], [leg(0.66), 0.522, leg(0.36), 0.512, 0.0066, 0.0054, -0.004], [leg(0.34), 0.502, leg(0.08), 0.478, 0.0085, 0.0042, -0.005], [leg(0.67), 0.565, leg(0.9), 0.592, 0.008, 0.0038, 0.004], [leg(0.69), 0.5, leg(0.94), 0.47, 0.0085, 0.004, 0.004], [leg(-0.02), 0.468, leg(0.03), 0.36, 0.011, 0.0028, 0.004],
    [leg(0.62), 0.205, leg(0.17), 0.232, 0.0092, 0.005, 0.006], [leg(0.24), 0.172, leg(-0.2), 0.188, 0.0085, 0.0058, -0.006], [leg(0.72), 0.152, leg(0.3), 0.145, 0.008, 0.006, 0.006], [leg(0.3), 0.128, leg(-0.12), 0.112, 0.0076, 0.0062, 0.005], [leg(0.84), 0.108, leg(0.42), 0.098, 0.0072, 0.0052, -0.004], [leg(-0.16), 0.142, leg(-0.42), 0.128, 0.0076, 0.0046, 0.003], [leg(0.5), 0.45, leg(0.46), 0.27, 0.012, 0.003, -0.005]],
  [-1]: [[leg(-0.2), 0.935, leg(0.1), 0.972, 0.0078, 0.0036, 0.005], [leg(-0.21), 0.912, leg(0.12), 0.905, 0.0078, 0.0034, -0.005], [leg(-0.19), 0.892, leg(0.04), 0.845, 0.009, 0.003, -0.004], [leg(0.7), 0.93, leg(0.4), 0.902, 0.0085, 0.0044, -0.006], [leg(0.71), 0.9, leg(0.48), 0.855, 0.0082, 0.0036, -0.003], [leg(0.24), 0.82, leg(0.27), 0.6, 0.0125, 0.0032, -0.006],
    [leg(0.38), 0.58, leg(0.12), 0.616, 0.0084, 0.004, 0.004], [leg(0.63), 0.556, leg(0.36), 0.552, 0.0066, 0.0056, -0.003], [leg(0.65), 0.53, leg(0.37), 0.517, 0.0068, 0.0056, -0.004], [leg(0.35), 0.508, leg(0.05), 0.49, 0.0082, 0.0044, -0.004], [leg(0.68), 0.575, leg(0.93), 0.606, 0.0082, 0.0036, 0.004], [leg(0.68), 0.505, leg(0.92), 0.482, 0.0082, 0.0042, 0.003], [leg(0.04), 0.46, leg(-0.02), 0.33, 0.0115, 0.0026, -0.004],
    [leg(0.6), 0.222, leg(0.14), 0.246, 0.0094, 0.0048, 0.005], [leg(0.28), 0.19, leg(-0.16), 0.198, 0.0085, 0.0056, -0.005], [leg(0.74), 0.166, leg(0.28), 0.158, 0.008, 0.006, 0.006], [leg(0.26), 0.136, leg(-0.14), 0.124, 0.0076, 0.006, 0.005], [leg(0.82), 0.118, leg(0.4), 0.104, 0.0074, 0.0054, -0.004], [leg(-0.14), 0.158, leg(-0.4), 0.14, 0.0076, 0.0046, 0.003], [leg(0.54), 0.43, leg(0.5), 0.26, 0.012, 0.0028, 0.005]],
};
const folds = { 1: creased(FOLDS[1], ROUND), [-1]: creased(FOLDS[-1], ROUND) } as Record<Turned, ReturnType<typeof creased>>;

/** Punkt auf dem rechten Bein: `q` läuft rundum, 0 vorn, ein Viertel außen */
function legAt(side: Turned, q: number, y: number, lift = 0): Vector3 {
  const a = q * PI * 2, c = Math.cos(a), s = Math.sin(a), rx = s > 0 ? outer(y) : inner(y), rz = c > 0 ? fore(y) : back(y), r = (Math.abs(s / rx) ** 2.12 + Math.abs(c / rz) ** 2.12) ** (-1 / 2.12), n = v3(s / rx, 0, c / rz).normalize();
  const calm = smooth(TOP, 1, y) * smooth(HEM + 0.004, HEM + 0.03, y), p = v3(HIP + s * r, y, 0.0035 * smooth(0.65, 0.54, y) * smooth(0.25, 0.5, y) + c * r);
  p.addScaledVector(n, folds[side](q * ROUND, y) * calm * mix(0.78, 1, smooth(0.25, 0.4, y)) + seam((q - 0.25) * ROUND, 0.0009, 0.0012) + 0.0008 * smooth(0.0085, 0.006, Math.abs((q - 0.236) * ROUND)) + slub(p, 0.0014, 21, side * 5) + lift);
  // Über dem Schritt treffen sich beide Beine in der Mittelnaht
  if (p.x < 0.004) p.x = mix(p.x, Math.max(0.0004, p.x), smooth(CROTCH - 0.05, CROTCH, y));
  return p;
}
export function buildTrousers(paint: RGB, bone: Bones): FreshPart {
  const net = new Net("hose", paint), rows = spaced([TOP, 1.03, 0.995, 0.965, 0.945, 0.927, 0.912, 0.897, 0.88, 0.862, 0.84, 0.815, 0.785, 0.75, 0.715, 0.68, 0.65, ...Array.from({ length: 20 }, (_, i) => mix(0.63, 0.455, i / 19)), 0.44, 0.42, 0.395, 0.365, 0.335, 0.305, 0.28, ...Array.from({ length: 24 }, (_, i) => mix(0.26, 0.085, i / 23)), 0.0785, 0.0755, 0.073, 0.0705, 0.067, 0.06, HEM, HEM - 0.0008, HEM, 0.085]), thin = spaced([...Array.from({ length: 74 }, () => 0), -0.0012, -0.0024, -0.0026]);
  for (const side of SIDES) {
    // Vorn liegt der Saum auf dem Schuh auf, hinten hängt er tiefer
    net.grid(48, 76, mirrored(side, (u, v) => { const y = rows(v), hem = seam(y - 0.0745, 0.001, 0.0013) + 0.0009 * smooth(0.0755, 0.072, y), p = legAt(side, u, y, hem + thin(v)), low = smooth(0.13, HEM, y); return p.setY(p.y + low * (0.0125 * Math.max(0, Math.cos(u * PI * 2)) - 0.005 * Math.max(0, -Math.cos(u * PI * 2)))); }), { closed: true });
  }
  const at = (u: number, v: number): [number, number] => [mix(0.395, 0.565, mix(0.07 * smooth(0.78, 1, v), 1 - 0.07 * smooth(0.78, 1, v), u)), mix(1.0, 0.918, v) - 0.006 * Math.sin(PI * u) * smooth(0.8, 1, v)], rim = spaced([0, 0.05, 0.075, 0.1, 0.2, 0.35, 0.5, 0.65, 0.8, 0.9, 0.925, 0.95, 1]);
  net.cloth(24, 24, (u0, v0) => { const u = rim(u0), v = rim(v0), [q, y] = at(u, v), edge = Math.min(u, 1 - u) * 0.058; return legAt(1, q, y, 0.0028 + 0.0012 * Math.sin(PI * u) * Math.sin(PI * v) + seam(Math.min(edge, (1 - v) * 0.082) - 0.0042, 0.0008, 0.0011) + seam(v * 0.082 - 0.0075, 0.0007, 0.0011)); }, { thick: 0.002, open: "ous" });
  return net.part([], (p) => {
    const n = p.x < 0 ? "l" : "r", hips = smooth(0.955, 1.045, p.y), shin = smooth(0.588, 0.498, p.y), foot = 0.12 * smooth(0.1, 0.06, p.y);
    return [[bone("hips"), hips], [bone(`thigh_${n}`), (1 - hips) * (1 - shin)], [bone(`shin_${n}`), (1 - hips) * shin * (1 - foot)], [bone(`foot_${n}`), (1 - hips) * shin * foot]];
  });
}
