// Schnee auf der gemalten Landschaft (`view` in land.ts): Hänge, Kuppe des Steins, Glaskuppel und die Dächer unter den Fenstern.
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { clamp, mix, type Painting, rgb, type Tone } from "./brush.ts";

/** Verschneiter Hang: Wald und Fels bleiben als dunklere Flecken stehen, sonst verschwände der Kraterrand im hellen Himmel. */
export const slopes = (kit: Kit, tone: Tone, white: Tone, [x, y, z]: V3): Tone => mix(tone, white, 0.15 + 0.6 * clamp((kit.noise(x * 0.9, y * 1.6 + z, 5) - 0.35) * 2.4));

type Houses = { gable: number; ground: (tone: Tone) => Tone; wall: (own: Tone) => Tone; roof: (own: Tone, fog: number) => Tone };
/** Häuser der Pilgerstadt. Unter den weißen Giebeln sind die Wände dunkler als sonst, erst dadurch sieht man den Schnee. */
export const housesIn = (near: Tone, haze: Tone, white?: Tone): Houses => white
  ? { gable: 0.85, ground: (tone) => mix(tone, white, 0.2), wall: (own) => mix(own, near, 0.3), roof: (_, fog) => mix(white, haze, fog * 0.3) }
  : { gable: 0.45, ground: (tone) => tone, wall: (own) => own, roof: (own) => mix(own, rgb(0x120a10), 0.3) };

/** Kuppe des Steins, `up` von 0 (Fuß) bis 1 (Scheitel). Zu den Flanken hin rutscht der Schnee ab. */
export const capped = (kit: Kit, own: Tone, white: Tone, up: number, [x, y]: V3): Tone => mix(own, white, 0.85 * clamp((up - 0.32 + (kit.noise(x * 2.3, y * 2.3, 8) - 0.5) * 0.4) * 2.6));

/** Haube auf der Glaskuppel mit unregelmäßigem Rand. `on`: Punkt der Kuppel zum Winkel, `k` ist der Anteil des Halbmessers. */
export function domeSnow(kit: Kit, p: Painting, on: (a: number, k?: number) => V2, r: number, white: Tone): void {
  const from = Math.PI * 0.16, to = Math.PI * 0.84, n = 36, at = (i: number) => from + ((to - from) * i) / n;
  const deep = (i: number) => 1 - Math.sin((Math.PI * i) / n) * (0.1 + 0.2 * kit.noise(i * 0.55, 3, 9));
  for (let i = 0; i < n; i++) p.shape([on(at(i), deep(i)), on(at(i), 1.02), on(at(i + 1), 1.02), on(at(i + 1), deep(i + 1))], r, white);
}

/** Schneedecke auf einem nahen Dach: oben rund und hell, unten ein unregelmäßiger Rand im Schatten */
export function banked(kit: Kit, p: Painting, [[x0, y0], [x1, y1]]: readonly [V2, V2], r: number, white: Tone, shade: Tone): void {
  const n = Math.max(6, Math.round((x1 - x0) / 0.06)), x = (i: number) => x0 + ((x1 - x0) * i) / n, y = (i: number) => y0 + ((y1 - y0) * i) / n;
  const top = (i: number) => y(i) + 0.02 + 0.03 * kit.noise(x(i) * 2.2, r, 3), low = (i: number) => y(i) - 0.3 - 0.3 * kit.noise(x(i) * 3.4, r, 4);
  for (let i = 0; i < n; i++) {
    const spots: V2[] = [[x(i), low(i)], [x(i + 1), low(i + 1)], [x(i + 1), top(i + 1)], [x(i), top(i)]], mid = (k: number) => top(k) - 0.05;
    p.shape([spots[0], spots[1], [x(i + 1), mid(i + 1)], [x(i), mid(i)]], r, shade);
    p.shape([[x(i), mid(i)], [x(i + 1), mid(i + 1)], spots[2], spots[3]], r, white);
  }
}
