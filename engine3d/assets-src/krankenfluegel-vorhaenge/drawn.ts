// Zugezogene Vorhänge: gemalt (`bild`) und deshalb ohne Raumlicht. Das Leinen leuchtet von draußen durch wie Papier, am hellsten in
// der Fensteröffnung, und die Sprossen liegen als weicher Schatten darauf. Im rechten Fenster schließt er nicht ganz.
import { BufferAttribute, type BufferGeometry } from "three";
import { cloth } from "../bett-links/bedding.ts";
import type { Kit } from "../kit/types.ts";
import { ROD, WINDOW } from "../krankenfluegel-huelle/measures.ts";

const HEM = 0.66, clamp = (t: number) => Math.min(1, Math.max(0, t));
const smooth = (t: number) => clamp(t) ** 2 * (3 - 2 * clamp(t));
type Rgb = readonly [number, number, number];
const DARK: Rgb = [66, 54, 40], MID: Rgb = [156, 128, 78], LIGHT: Rgb = [244, 222, 158];
const blend = (a: Rgb, b: Rgb, t: number): Rgb => [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * clamp(t)) as unknown as Rgb;
/** Licht hinter dem Stoff: 1 mitten in der Öffnung, am Rand weich. `x` ab Fenstermitte, `y` über dem Boden */
function behind(x: number, y: number): number {
  const { half, sill, spring } = WINDOW, top = sill + spring, out = y > top ? Math.hypot(x, y - top) - half : Math.max(Math.abs(x) - half, sill - y);
  const open = 1 - smooth((out + 0.1) / 0.24), bar = (d: number, w: number) => 1 - smooth(Math.abs(d) / w);
  const cross = Math.max(bar(x, 0.075) * 0.55, bar(y - top, 0.07) * 0.5, bar(Math.abs(x) - 0.3, 0.035) * 0.22, ...[0.44, 0.88, 1.32, 1.76].map((v) => bar(y - sill - v, 0.035) * 0.22));
  return open * (1 - cross) * (0.72 + 0.28 * smooth((y - sill) / 2.4));
}
/** So breit klafft der rechte Vorhang ab der Fenstermitte. */
export const GAP = 0.09;
/** Halbe Bahn von der Stangenseite bis zur Mitte. `gap`: So weit fehlt der Stoff an der Mitte. */
function half(kit: Kit, cx: number, s: 1 | -1, gap: number, seed: number): BufferGeometry {
  const wide = ROD.half - gap, drop = ROD.y - 0.03 - HEM, folds = 7;
  const phase = (u: number, v: number) => u * folds * Math.PI * 2 + 1.3 * kit.noise(u * 2, v * 1.6, seed);
  const g = cloth(54, 56, (u, v) => {
    const t = s < 0 ? 1 - u : u, x = cx + s * (ROD.half - wide * t * (1 + 0.015 * Math.sin(v * 6))), y = ROD.y - 0.03 - drop * v;
    return [x, y + 0.012 * Math.sin(phase(u, 1)) * v, ROD.z + (0.02 + 0.018 * v) * Math.sin(phase(u, v))];
  }, 0);
  const p = g.attributes.position, colors = new Uint8Array(p.count * 4);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), v = (ROD.y - 0.03 - y) / drop, t = (ROD.half - s * (x - cx)) / wide, fold = (p.getZ(i) - ROD.z) / (0.02 + 0.018 * v), weave = kit.noise(x * 30, y * 6, seed) - 0.5;
    // Wo der Stoff doppelt liegt (Tal der Falte), kommt weniger durch
    const lit = behind(x - cx, y) * (0.74 + 0.26 * fold) + 0.05 * weave, base = blend(DARK, MID, 0.35 + 0.22 * fold + 0.25 * smooth((y - HEM) / 3) - 0.25 * smooth((0.1 - t) / 0.1));
    blend(base, LIGHT, lit).forEach((c, k) => { colors[i * 4 + k] = Math.round(c); });
  }
  g.setAttribute("color", new BufferAttribute(colors, 4, true));
  g.userData.painted = true;
  return g;
}
export const drawn = (kit: Kit): BufferGeometry[] => WINDOW.x.flatMap((x, i) => [half(kit, x, -1, -0.02, i * 2 + 1), half(kit, x, 1, i === 2 ? GAP : -0.01, i * 2 + 2)]);
/** Gemaltes wirft keinen Schatten. Deshalb hängt hinter dem Stoff eine dunkle Bahn, die nur am Spalt Sonne durchlässt. */
export const lining = (kit: Kit): BufferGeometry[] => WINDOW.x.flatMap((x, i) => {
  const wide = ROD.half - 0.03, tall = ROD.y - HEM - 0.08, from = i === 2 ? GAP : 0, plate = (w: number, at: number) => kit.place(kit.bevelBox(w, tall, 0.006, { bevel: 0 }), { at: [x + at, HEM + tall / 2 + 0.04, ROD.z - 0.055] });
  return [plate(wide, -wide / 2), plate(wide - from, from + (wide - from) / 2)];
});
