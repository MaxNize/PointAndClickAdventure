// Zwei alte Wolldecken: eine liegt über dem Schirm und hängt vorn herab, die andere hängt links als Vorhang zur Fackel hin.
import type { BufferGeometry } from "three";
import { cloth } from "../bett-links/bedding.ts";
import type { V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { BAR, crest, SCREEN } from "./plan.ts";

const mix = (a: number, b: number, t: number) => a + (b - a) * t, clamp = (t: number) => Math.min(1, Math.max(0, t));
/** Hintere Kante des Schirms oben */
const back = (x: number) => mix(SCREEN.left[1], SCREEN.right[1], clamp((x - SCREEN.left[0]) / (SCREEN.right[0] - SCREEN.left[0]))) - SCREEN.lean - 0.03;
/** Höhe des Tuchs über den Brettern und über der vorderen Stange */
const top = (x: number) => crest(x) + 0.012, bar = (x: number) => crest(x) - 0.05;
/** Lage der Falten vorn, auch die Farbe folgt ihr */
const folds = (kit: Kit, x: number) => x * 31 + 2.4 * kit.noise(x * 3, 1, 4);

/** Unterer Saum vorn: links hoch, zum Pfeiler hin tief. So bleibt ein dunkler Eingang wie bei einem Zelt. */
const hem = (kit: Kit, x: number) => mix(1.84, 0.85, clamp((x - 13.7) / 0.9) ** 2) + 0.07 * (kit.noise(x * 4, 2, 5) - 0.5);

/** Decke über dem Schirm: `s` läuft von hinten über die vordere Stange zum Saum, `x` quer. Links fällt sie eine Handbreit über die Kante. */
function over(kit: Kit, s: number, along: number): V3 {
  const { noise } = kit, left = SCREEN.left[0] - 0.035, side = Math.max(0, left - along), x = Math.max(left, along), z0 = back(x), z1 = BAR.z, r = BAR.r + 0.008;
  const wide = folds(kit, x), rough = 0.012 * (noise(x * 9, s * 7, 3) - 0.5);
  let p: V3;
  if (s < 0.2) p = [x, mix(top(x) - 0.2, top(x), s / 0.2), z0 - 0.012];
  else if (s < 0.5) { const t = (s - 0.2) / 0.3; p = [x, mix(top(x), bar(x) + r, t) - 0.05 * Math.sin(Math.PI * t) * (0.6 + 0.6 * noise(x * 4, 7, 2)) * clamp((z1 - z0) / 0.2), mix(z0, z1, t)]; }
  else { const t = (s - 0.5) / 0.5, low = clamp(t * 1.6), fold = low * (0.024 * Math.sin(wide) + 0.009 * Math.sin(x * 71)); p = [x + low * 0.008 * Math.cos(wide), mix(bar(x) + r * 0.6, hem(kit, x), t), z1 + r * (1 - 0.5 * low) + fold]; }
  return [p[0] - Math.min(side, 0.02) - 0.02 * (side / 0.16) * noise(s * 9, 3, 1), p[1] - side + rough, p[2]];
}
/** Vorhang links: `t` läuft nach vorn, `v` nach oben. Vorn schlägt er um die Stütze. */
function curtain(kit: Kit, t: number, v: number, inner: number): V3 {
  const { noise } = kit, low = 1 - v, wrap = clamp((t - 0.82) / 0.18), bottom = 0.3 + 0.06 * noise(t * 3, 9, 2), y = mix(bottom, bar(SCREEN.left[0]) + 0.012, v);
  const wave = (0.012 + 0.03 * low) * Math.sin(t * 15 + 1.6 * noise(t * 2, v * 1.5, 6)) + 0.012 * (noise(t * 6, v * 8, 8) - 0.5);
  return [SCREEN.left[0] - 0.03 + inner - Math.max(0, wave + 0.008) + 0.05 * wrap ** 2, y, mix(0.96, 1.322, t ** (1 - 0.25 * low)) - 0.02 * low * (1 - wrap)];
}
const NT = 32, NV = 28;
/** `painted` sieht man von außen. `lining` ist die Innenseite des Vorhangs aus Stoff: Beim Backen geht Licht durch Gemaltes hindurch. */
export function blankets(kit: Kit): { painted: BufferGeometry[]; lining: BufferGeometry } {
  const from = SCREEN.left[0] - 0.195, to = SCREEN.right[0] + 0.03;
  const roof = cloth(38, 40, (s, u) => over(kit, s, mix(from, to, u)));
  const flap = cloth(NT, NV, (t, v) => curtain(kit, t, v, 0), 0), lining = kit.paint(cloth(NV, NT, (v, t) => curtain(kit, t, v, 0.008), 0), { tone: -1, dirt: 0.6 });
  // Die Lampe der Fackel schwebt nur 40 cm daneben und brennt jeden Stoff rosa aus. Deshalb ist er gemalt wie der Korb der Fackel.
  const paint = (g: BufferGeometry, [base, deep, light]: readonly [string, string, string], fold: (p: V3) => number, edge: (p: V3) => number) => {
    kit.paintColor(g, base);
    kit.paintColor(g, deep, { where: (p) => clamp(0.55 * fold(p) + 0.7 * clamp((kit.noise(p[0] * 5, p[1] * 3, p[2] * 5) - 0.45) * 3)) });
    return kit.paintColor(g, light, { where: edge });
  };
  return { lining, painted: [
    // Falten und Saum vorn: Im schwachen Licht trägt nur die Farbe. Der helle Saum hebt sich vom Dunkel darunter ab.
    paint(roof, ["#33271a", "#1c140d", "#4d3a24"], ([x, y, z]) => (z > BAR.z - 0.03 && y < bar(x) - 0.03 ? clamp(0.5 - 0.9 * Math.sin(folds(kit, x))) * clamp((bar(x) - y) / 0.2) : 0), ([x, y, z]) => (z > BAR.z - 0.02 ? clamp(1 - (y - hem(kit, x)) / 0.03) : 0)),
    paint(flap, ["#2e2015", "#170f0a", "#4a2f1a"], ([x]) => clamp((x - SCREEN.left[0] + 0.045) / 0.03), ([x, y, z]) => 0.6 * clamp((z - 1.27) / 0.05) * kit.noise(x * 20, y * 5, 3)),
  ] };
}
