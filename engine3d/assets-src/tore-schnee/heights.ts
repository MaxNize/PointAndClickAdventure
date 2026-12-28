// Wo der Schnee im Hof der Tore liegt, als reine Rechnung ohne three: Netz und Tests lesen dieselben Höhen. Meter im Raum wie in tore-huelle/plan.ts.
// Der Wind kommt von links vorn. Er drückt den Schnee an Mauerfüße und in Ecken, nach rechts läuft jede Wehe in flache Zungen aus.
import type { V2 } from "../kit/index.ts";
import { GUTTER, PIER, YARD } from "../tore-huelle/plan.ts";

export type Noise = (x: number, y: number, z: number, seed?: number) => number;
/** Gasse, auf der man geht: die Lauffläche des Raums. Hier ist der Schnee festgetreten (cover.ts), Wehen liegen daneben. */
export const LANE: readonly V2[] = [[4.9, 0.8], [9.1, 0.8], [9.1, 2.4], [11.75, 2.4], [10.5, 7], [3.5, 7], [2.25, 2.4], [4.9, 2.4]];
/** Prellstein, wie in base.json: Ort und Halbmesser am Fuß */
export const BOLLARD = { x: 3.1, z: 6.5, r: 0.2, top: 0.7 } as const;
/** Der Rand taucht in den Boden ein. Läge er darauf, flackerte er. */
export const SUNK = 0.014;
/** Fuß des Pfeilers: so weit steht er vor der Mauer und zu beiden Seiten */
const FOOT = { left: PIER.x - PIER.w / 2 - 0.12, right: PIER.x + PIER.w / 2 + 0.12, front: PIER.deep + 0.12 } as const;

export const clamp = (v: number): number => Math.min(1, Math.max(0, v));
export const ease = (from: number, to: number, v: number): number => { const t = clamp((v - from) / (to - from)); return t * t * (3 - 2 * t); };

/** Abstand zur Gasse, innen 0 */
export function offLane(x: number, z: number): number {
  let inside = false, least = Infinity;
  LANE.forEach((a, i) => {
    const b = LANE[(i + 1) % LANE.length]!, [dx, dz] = [b[0] - a[0], b[1] - a[1]], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz));
    least = Math.min(least, Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z));
    if (a[1] > z !== b[1] > z && x < a[0] + ((z - a[1]) / (b[1] - a[1])) * (b[0] - a[0])) inside = !inside;
  });
  return inside ? 0 : least;
}
/** Abstand zu einem Rechteck im Grundriss, innen 0 */
const offBox = (x: number, z: number, x0: number, x1: number, z0: number, z1: number): number => Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1));

/** Wie der Schnee gegen eine Wand steigt: `d` Abstand, `reach` so weit reicht er. Oben rund, unten flach ausgezogen, dicht an der Wand hat der Wind eine Kehle geblasen. */
const lean = (d: number, reach: number): number => (d >= reach ? 0 : (0.5 + 0.5 * Math.cos((Math.PI * d) / reach)) ** 1.35 * (1 - 0.22 * Math.exp(-((d / 0.09) ** 2))));

export type Drift = { readonly name: string; /** x von bis, z von bis */ readonly area: readonly [number, number, number, number]; /** Liegt vorn im Bild: feineres Netz, mehr Krümel */ readonly near?: true; /** Liegt im Schein der Laterne: weniger Schmutz, sonst würde sie rosa */ readonly warm?: true; /** Höhe ohne Feinheiten */ body(x: number, z: number, noise: Noise): number };
/** Anfang lang und flach, Ende steiler: so steht eine Wehe im Wind. `t` läuft von 0 bis 1 mit dem Wind. */
const windward = (t: number, crest = 0.62): number => (t <= 0 || t >= 1 ? 0 : t < crest ? ease(0, crest, t) ** 1.25 : 1 - ease(crest, 1, t));
/** Zunge von der linken Mauer in den Hof. Ihr Kamm liegt bei `z`, `wide` so breit, `reach` so weit. */
const tongue = (name: string, z: number, wide: readonly [number, number], high: number, reach: number): Drift => ({
  name, near: true, area: [-0.02, Math.min(2.45, reach + 0.3), z - wide[0], z + wide[1]],
  body(x, q, noise) {
    // Nach rechts weht sie leicht nach hinten, zum Tor hin.
    const mid = z - 0.13 * x, s = q < mid ? (q - mid) / wide[0] : (q - mid) / wide[1], across = s <= -1 || s >= 1 ? 0 : (1 - s * s) ** (q < mid ? 1.6 : 2.1);
    return high * across ** 0.8 * lean(Math.max(0, x), reach * (0.62 + 0.38 * across) * (0.82 + 0.36 * noise(x * 0.4, q * 2.1, 3, 2)));
  },
});
export const DRIFTS: readonly Drift[] = [
  // An der Torwand unter der Luke: steigt mit dem Wind bis an den Pfeiler
  { name: "wehe-luke", warm: true, area: [9.62, 12.2, 0, 1.75], body: (x, z, noise) => { const t = (x - 9.62) / 2.36, d = Math.min(z, Math.hypot(Math.max(0, FOOT.left - x), Math.max(0, z - FOOT.front)) + 0.02); return 0.33 * ease(0, 0.95, t) ** 1.2 * lean(d, (0.45 + 1.1 * clamp(t)) * (0.8 + 0.4 * noise(x * 1.7, 1, z * 0.5, 4))) * (1 - ease(FOOT.left - 0.12, FOOT.left + 0.24, x) * ease(FOOT.front - 0.1, FOOT.front + 0.05, z)); } },
  // Vor dem Pfeiler flach, denn dort sinkt das Gegengewicht, dahinter hoch in die Ecke
  { name: "wehe-ecke", area: [11.86, 14.02, 0, 2.15], body: (x, z, noise) => { const wall = x < FOOT.right ? z - FOOT.front : Math.min(z, offBox(x, z, FOOT.left, FOOT.right, 0, FOOT.front) + 0.04), side = 14 - x, wave = 0.8 + 0.4 * noise(x * 1.4, 7, z * 0.6, 4); const low = 0.17 * lean(Math.max(0, wall), 1.1 * wave), back = 0.36 * ease(12.6, 13.5, x) * lean(Math.max(0, wall), 1.7 * wave), flank = 0.36 * lean(side, 1.9 * wave) * (1 - ease(1.1, 2.15, z)); return ease(11.86, 12.5, x) * Math.min(0.47, low + Math.hypot(back, flank) * 0.92); } },
  // Rechte Mauer: Hier staut sich, was der Wind durch den Hof trägt.
  { name: "wehe-rechts", near: true, area: [11.5, 14.02, 2.3, 4.7], body: (x, z, noise) => 0.42 * windward((4.7 - z) / 2.4, 0.55) ** 0.8 * lean(14 - x, 2.45 * (0.6 + 0.4 * noise(x * 0.5, 9, z * 1.9, 4))) },
  { name: "wehe-rechts-vorn", near: true, area: [11.45, 14.02, 4.9, 7.3], body: (x, z, noise) => 0.5 * windward((7.3 - z) / 2.4, 0.5) ** 0.8 * lean(14 - x, 2.5 * (0.6 + 0.4 * noise(x * 0.5, 9, z * 1.9, 4))) },
  tongue("wehe-links-tor", 1.75, [1.08, 0.95], 0.34, 2.45),
  tongue("wehe-links", 3.75, [1.0, 1.1], 0.3, 2.5),
  // Am Prellstein staut sich der Schnee links, um seinen Fuß läuft eine Kehle.
  { name: "wehe-prellstein", near: true, area: [0.9, 3.42, 5.35, 7.55], body: (x, z, noise) => { const { x: bx, z: bz, r } = BOLLARD, d = Math.hypot(x - bx, z - bz) - r, long = windward((x - 0.9) / 2.45, 0.8), s = (z - bz + 0.12 * (x - bx)) / 1.02; return long * 0.25 * Math.max(0, 1 - s * s) ** 1.7 * (0.75 + 0.5 * noise(x * 1.3, 2, z * 2, 3)) * (0.42 + 0.58 * ease(0, 0.24, d)) + 0.05 * lean(Math.max(0, d), 0.3) * (1 - ease(bx, bx + 0.25, x)); } },
  tongue("wehe-links-vorn", 8.45, [1.05, 1.1], 0.32, 2.8),
];

/** So viel höher als in `body` türmt sich der Schnee, denn der Hof ist offen. */
const HEAP = 1.38;
/** Dünnes läuft flach aus, statt mit einer Kante zu enden. Dickes bleibt fast, wie es ist. */
const toe = (raw: number): number => (raw <= 0 ? 0 : (raw * raw) / (raw + 0.05));

/** Höhe über dem Boden, an der Gasse und an der Rinne läuft alles auf null. Unter null liegt kein Schnee. */
export function heightOf({ body, area: [x0, x1, z0, z1] }: Drift, x: number, z: number, noise: Noise): number {
  const raw = toe(HEAP * body(x, z, noise)), thick = clamp(raw / 0.12), away = offLane(x, z);
  // Quer zum Wind stehen Rippen: flach angeweht, dahinter eine Kante. Längs dazu fasert der Rand aus.
  const along = x * 0.93 - z * 0.37, across = x * 0.37 + z * 0.93, phase = along / 0.42 + 2.2 * noise(along * 0.8, across * 1.3, 5, 3), saw = phase - Math.floor(phase), rib = (saw < 0.78 ? saw / 0.78 : (1 - saw) / 0.22) - 0.5;
  const fibre = noise(along * 0.9, across * 7, 11, 4) - 0.5, crumb = noise(x * 13, z * 13, 2, 3) - 0.5, patch = noise(along * 3.4, across * 8, 1, 7) - 0.5, edge = Math.min(ease(x0, x0 + 0.02 + 0.2 * Number(x0 > 0), x), ease(x1, x1 - 0.12, x) + Number(x1 > YARD.w), ease(z1, z1 - 0.2, z), z0 > 0 ? ease(z0, z0 + 0.2, z) : 1);
  const swept = ease(0.02, 0.55 + 0.35 * noise(x * 2.3, z * 2.3, 8, 3), away), free = z0 > GUTTER.front + 0.05 || x < 9.5 ? ease(GUTTER.front + 0.05, GUTTER.front + 0.3, z) : 1;
  return (raw + 0.022 * rib * thick * (1 - 0.5 * thick) * 2 + 0.06 * fibre * Math.min(1, raw / 0.05) * (1 - 0.6 * thick) + 0.034 * patch * Math.min(1, raw / 0.02) * (1 - thick) + 0.007 * crumb * thick + 0.018 * (noise(x * 21, z * 21, 6, 8) - 0.5) * Math.min(1, raw / 0.012) * (1 - thick)) * swept * free * clamp(edge) - SUNK;
}
