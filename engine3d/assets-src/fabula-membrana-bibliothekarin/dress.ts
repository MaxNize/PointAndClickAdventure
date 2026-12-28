// Fabulas Kleid ab der Taille: ein langer, schmaler Rock, der unter der Kordel eingekräuselt ist und in ungleich breiten Falten bis zum
// Knöchel fällt. Dazu die Saumblende, der Kragen mit zwei Spitzen und die umgeschlagenen Manschetten aus Leinen.
import type { Vector3 } from "three";
import { Net } from "../kit/figur/mesh.ts";
import { noise3 } from "../kit/figur/random.ts";
import { fold, keyed, mix, smooth, v3, type RGB, type Surface } from "../kit/figur/shape.ts";

const WAIST = 0.946, LOW = 0.112;
const wide = keyed([[0, 0.114], [0.06, 0.1215], [0.29, 0.1355], [0.53, 0.1475], [0.77, 0.1635], [1, 0.184]]), deep = keyed([[0, 0.0965], [0.06, 0.1015], [0.29, 0.1075], [0.53, 0.1165], [0.77, 0.1285], [1, 0.1415]]);
/** Fläche des Rocks. Die Naht liegt hinten. `v` 0 am Bund, 1 am Saum */
export const skirtAt: Surface = (u, v) => {
  const turn = Math.PI + u * Math.PI * 2, s = Math.sin(turn), c = Math.cos(turn), r = 1 / Math.hypot(s / wide(v), c / deep(v));
  // Elf Falten: ungleich breit, sie öffnen sich nach unten und wandern dabei leicht zur Seite
  const phase = turn * 5.5 + 0.75 * Math.sin(turn * 2 + 0.8) + 0.45 * Math.sin(turn * 3 - 0.6) + 0.35 * v * Math.sin(turn + 1), main = fold(phase), wild = noise3(s * 4, v * 2.4, c * 4);
  const grown = smooth(0, 0.75, v), small = 0.0034 * Math.exp(-v / 0.1) * fold(turn * 21 + 1.4 * Math.sin(turn * 4)), minor = 0.0024 * smooth(0.12, 0.5, v) * fold(phase * 2 + 0.9 + wild);
  const out = r + mix(0.0034, 0.025, grown) * (main + 0.02) + small + minor + 0.0045 * grown * wild;
  return v3(out * s, mix(WAIST, LOW, v) - 0.0045 * v * wild - 0.003 * v * main, out * c);
};
export function buildSkirt(paint: { cloth: RGB; lining: RGB; hem: RGB }): Net[] {
  const cloth = new Net("rock", paint.cloth), lining = new Net("rockfutter", paint.lining), hem = new Net("saum", paint.hem), cols = 216;
  cloth.cloth(cols, 40, skirtAt, { thick: 0.0019, closed: true, inside: lining, open: "u" });
  hem.grid(cols, 3, (u, v) => skirtAt(u, mix(0.967, 1.001, v)), { closed: true, offset: 0.0012 });
  for (const at of [0.966, 1]) hem.tube(cols, 5, (t) => { const p = skirtAt(t % 1, at); return p.addScaledVector(v3(p.x, 0, p.z).normalize(), 0.0011); }, () => 0.0014, { length: 1 });
  return [cloth, lining, hem];
}
/** Kordel in der Taille: zwei Stränge, umeinander gedreht */
export function buildBelt(paint: RGB): Net {
  const net = new Net("guertel", paint), TURNS = 34;
  for (const half of [0, Math.PI]) net.tube(230, 6, (t) => {
    const a = Math.PI + t * Math.PI * 2, w = t * Math.PI * 2 * TURNS + half, s = Math.sin(a), c = Math.cos(a), r = 1 / Math.hypot(s / 0.1185, c / 0.1) + 0.0022 * Math.cos(w);
    return v3(s * r, 0.941 + 0.0028 * Math.sin(w) + 0.0012 * Math.sin(a * 3), c * r);
  }, () => 0.0032, { length: 0.75 });
  return net;
}
/** Kragen: Steg am Hals, darüber umgelegt, vorn zwei Spitzen, die auf dem Kleid liegen */
export function buildCollar(paint: RGB): Net {
  const net = new Net("kragen", paint), rise = keyed([[0, 1.201], [0.3, 1.2225], [0.42, 1.227], [0.55, 1.2235], [1, 1.2115]]), round = keyed([[0, 0.0385], [0.3, 0.0385], [0.42, 0.041], [0.55, 0.0465], [1, 0.0655]]);
  net.cloth(84, 14, (u, v) => {
    const turn = mix(0.07, 2 * Math.PI - 0.07, u), s = Math.sin(turn), c = Math.cos(turn), over = smooth(0.48, 1, v), near = Math.min(turn, 2 * Math.PI - turn), point = Math.max(0, 1 - Math.abs(near - 0.42) / 0.36) ** 1.15, open = smooth(0.5, 0, near);
    const r = round(v) + over * (0.022 * point + 0.0018 * noise3(s * 7, 1, c * 7)) - 0.003 * open * (1 - over), y = rise(v) - over * (0.046 * point + 0.002 * open) - 0.005 * open * (1 - over);
    return v3(r * s * (1 + 0.1 * over * point), y, r * c * (1 - 0.06 * over * open));
  }, { thick: 0.0021, open: "ous" });
  return net;
}
/** Manschetten: umgeschlagenes Leinen mit gerolltem Rand. `arms`: Ellbogen und Handgelenk je Seite */
export function buildCuffs(paint: RGB, arms: readonly { elbow: Vector3; wrist: Vector3 }[]): Net {
  const net = new Net("manschette", paint), size = keyed([[0, 0.0215], [0.1, 0.0272], [0.24, 0.0288], [0.6, 0.0302], [0.84, 0.0312], [0.94, 0.0304], [1, 0.0268]]), along = keyed([[0, 0.0145], [0.1, 0.0178], [0.24, 0.0165], [0.84, -0.0105], [0.94, -0.0125], [1, -0.011]]);
  arms.forEach(({ elbow, wrist }, i) => {
    const axis = wrist.clone().sub(elbow).normalize(), x = v3(0, 0, 1).cross(axis).normalize(), y = axis.clone().cross(x);
    net.grid(30, 12, (u, v) => { const a = u * Math.PI * 2, slit = 0.0022 * Math.exp(-(((a - 2.2) / 0.09) ** 2)), r = size(v) - slit + 0.0009 * noise3(Math.cos(a) * 2, v * 3 + i * 5, Math.sin(a) * 2); return wrist.clone().addScaledVector(axis, along(v)).addScaledVector(x, Math.cos(a) * r).addScaledVector(y, Math.sin(a) * r); }, { closed: true });
  });
  return net;
}
