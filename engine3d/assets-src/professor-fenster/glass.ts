// Das Glas der Scherben: welche Farbe jede hat, wie sie im Durchlicht aussieht und wie sie das Licht der Lagerlampe färbt. Modell,
// Farbbild (kit/stained.ts) und der Test der Fundorte fragen alle hier, damit Fenster, Strahlen und Lichtfleck zusammenpassen.
import { Color, SRGBColorSpace } from "three";
import { middleOf } from "../kit/mend.ts";
import type { V2 } from "../kit/solid.ts";
import type { GlassColor, Through } from "../kit/stained.ts";
import type { Kit } from "../kit/types.ts";
import { WINDOW } from "../professorenzimmer-huelle/measures.ts";

/** Farben des Glases, im Schatten und nah an der Lampe. Trübe Scherben sind gemalt. Alle bleiben matter als jede Seelenfarbe (docs/licht-professorenzimmer.md). */
export const GLASS = {
  silber: ["#141b31", "#d3e2ff"], honig: ["#1e150f", "#bfa97c"], rauch: ["#0c0e18", "#5f6c8c"], gruen: ["#0d1615", "#5f8577"],
} as const;
export type Tint = keyof typeof GLASS | "klar";
/** Wie viel Licht durchkommt und wie blass es gegen das Glas selbst ist. Silber bleibt der Hauptton. */
const PASS: Record<Tint, { light: number; pale: number }> = { silber: { light: 1, pale: 0 }, klar: { light: 1, pale: 1 }, honig: { light: 1, pale: 0 }, rauch: { light: 0.62, pale: 0 }, gruen: { light: 0.95, pale: 0.15 } };

/** Hier steht von der Standardkamera aus die Lampe hinter der Scheibe. Von diesem Punkt laufen im Bild alle Strahlen weg. */
const FOCUS = [WINDOW.x, 4.11] as const;
const fan = (x: number, y: number) => Math.atan2(x - FOCUS[0], FOCUS[1] - y);
/** Scherben, die im Bild hintereinander im selben Strahl liegen, haben oft dieselbe Farbe. Sonst mischen sich alle zu Grau. */
const FAN: readonly Tint[] = ["silber", "gruen", "silber", "rauch", "honig", "silber", "klar", "rauch", "silber", "honig", "klar", "silber", "rauch", "silber", "honig", "silber", "gruen", "silber"];
const STRAY: readonly Tint[] = ["silber", "klar", "silber", "honig", "rauch", "silber", "gruen"];
/** Saat der Farben, gesucht: Beide Fundorte jedes Möbels bekommen gleich helles und gleich gefärbtes Licht, ein Test rechnet nach. */
export const TINTS = "glas-22976";

export function tintsOf(kit: Kit, shards: readonly (readonly V2[])[], seed = TINTS): Tint[] {
  const random = kit.rng(seed), turn = random() * FAN.length;
  return shards.map((s) => {
    const [x, y] = middleOf(s), at = (fan(x, y) / 2.4 + 0.5) * FAN.length + turn, stray = random() < 0.3;
    return stray ? STRAY[Math.floor(random() * STRAY.length)] : FAN[Math.floor(at) % FAN.length];
  });
}
/** Verschiebt die Schlieren je Scherbe, so gewählt, dass kein Fundort eine dunklere Schliere abbekommt als sein Gegenüber. */
const OFFSET = 17.3;
/** Schlieren im Glas, 0 bis 1. Sie laufen von der Lampe weg und stehen im Dunst als feine Streifen. */
export const streak = (kit: Kit, x: number, y: number, seed: number): number => kit.noise(fan(x, y) * 48 + seed * OFFSET, Math.hypot(x - FOCUS[0], y - FOCUS[1]) * 1.6, seed);

export function through(tint: Tint): Through {
  const { light, pale } = PASS[tint], c = new Color(tint === "klar" ? "#ffffff" : GLASS[tint][1]).getRGB(new Color(), SRGBColorSpace), top = Math.max(c.r, c.g, c.b);
  const [r, g, b] = [c.r, c.g, c.b].map((v) => (v / top + (1 - v / top) * pale) * light), out = new Color().setRGB(r, g, b, SRGBColorSpace);
  return [out.r, out.g, out.b];
}
const inside = (x: number, y: number, p: readonly V2[]) => p.reduce((odd, [ax, ay], i) => { const [bx, by] = p[(i + 1) % p.length]; return ay > y !== by > y && x < ax + ((y - ay) * (bx - ax)) / (by - ay) ? !odd : odd; }, false);
/** Farbe des Lichts hinter jedem Punkt der Scheibe */
export function lightThrough(kit: Kit, shards: readonly (readonly V2[])[], seed?: string): GlassColor {
  const colors = tintsOf(kit, shards, seed).map(through);
  return (x, y) => {
    const i = shards.findIndex((s) => inside(x, y, s));
    if (i < 0) return undefined;
    const dim = 1 - 0.35 * streak(kit, x, y, i), [r, g, b] = colors[i];
    return [r * dim, g * dim, b * dim];
  };
}
