// Was im Magazin auf den Regalen liegt, als einfache Körper: Bücherstapel, aufgeklappte Bände, Trichter, Kolben und Rollen. Aus der
// Nähe Unordnung, im Licht von Vitas Stein die Umrisse von Häusern. Maße in Metern, Ursprung ist die Mitte der Regaloberkante.
export type Piece =
  | { kind: "box"; size: readonly [number, number, number]; at: readonly [number, number, number]; roll?: number }
  | { kind: "cone" | "tube"; r: number; h: number; at: readonly [number, number, number] }
  | { kind: "ball"; r: number; at: readonly [number, number, number] };
export type Shelf = { id: string; at: readonly [number, number]; turn: number; wide: number; high: number };

/** Oberkante aller zwölf Regale, wie in base.json */
export const TOP = 2.35;
const row = (z: number, high: number, wide: number, list: readonly (readonly [string, number, number])[]): Shelf[] => list.map(([id, x, turn]) => ({ id, at: [x, z], turn, wide, high }));
export const SHELVES: readonly Shelf[] = [
  ...row(3.35, 0.4, 1, [["a1", 0.5, 40], ["a2", 3.45, -40], ["h1", 4.45, 40], ["h2", 7.55, -40], ["g1", 8.55, 40], ["g2", 11.5, -40]]),
  ...row(1.25, 0.42, 1.2, [["a3", 0.95, 22], ["a4", 2.85, -22], ["h3", 5.05, 22], ["h4", 6.95, -22], ["g3", 9.15, 22], ["g4", 11.05, -22]]),
];

/** Ein Haus um x = 0, unten bei 0: Breite und Höhe */
type House = (w: number, h: number, n: number) => Piece[];
const DEEP = 0.1, slab = (x: number, y: number, w: number, h: number, d = DEEP): Piece => ({ kind: "box", size: [w, h, d], at: [x, y + h / 2, 0] });
const tan = (deg: number): number => Math.tan((deg * Math.PI) / 180);
/** Liegende Bände übereinander, jeder ein wenig verrutscht */
function pile(x: number, w: number, y: number, h: number, seed: number): Piece[] {
  const n = Math.max(1, Math.round(h / 0.045)), t = h / n;
  return Array.from({ length: n }, (_, i) => slab(x + (i ? Math.sin(i * 5 + seed) * 0.004 : 0), y + i * t, w * (1 - 0.05 * Math.abs(Math.sin(i * 3 + seed))), t, DEEP - 0.01 * (i % 2)));
}
/** Aufgeklapptes Buch, mit dem Rücken nach oben: das Satteldach */
function roof(w: number, y: number, deg: number): Piece[] {
  const half = w / 2 + 0.012, long = half / Math.cos((deg * Math.PI) / 180);
  return [-1, 1].map((s) => ({ kind: "box", size: [long, 0.014, DEEP], at: [(s * half) / 2, y + (half * tan(deg)) / 2, 0], roll: -s * deg }));
}
const rise = (w: number, deg: number): number => (w / 2 + 0.012) * tan(deg);
/** Schmale Klötze zwischen zwei Lagen: Das Licht fällt hindurch, im Schatten sind es Fenster. Höhe zusammen 0,07 */
const STOREY = 0.07;
function windows(w: number, y: number): Piece[] {
  const n = Math.max(2, Math.round(w / 0.055)), post = 0.016;
  return [...Array.from({ length: n + 1 }, (_, i) => slab(-w / 2 + post / 2 + ((w - post) * i) / n, y, post, STOREY - 0.02, 0.025)), slab(0, y + STOREY - 0.02, w, 0.02, 0.04)];
}
const gable: House = (w, h, n) => { const body = h - rise(w, 54); return [...pile(0, w, 0, body, n), ...roof(w, body, 54), slab(0, body, w * 0.5, rise(w, 54) * 0.42)]; };
/** Haus mit erleuchteten Fenstern unter dem Dach */
const lit: House = (w, h, n) => { const body = h - rise(w, 40); return [...pile(0, w, 0, body - STOREY, n), ...windows(w, body - STOREY), ...roof(w, body, 40), slab(0, body, w * 0.55, rise(w, 40) * 0.4)]; };
/** Trichter, umgedreht auf einem hohen Stapel, darunter ein Fenster */
const spire: House = (w, h, n) => { const tip = h * 0.42, body = h - tip; return [...pile(0, w, 0, body - STOREY, n), ...windows(w, body - STOREY), { kind: "cone", r: w * 0.64, h: tip, at: [0, body, 0] }]; };
/** Rundkolben in einem Stapel, Hals nach oben: Kuppel mit Laterne */
const dome: House = (w, h, n) => { const r = w * 0.48, body = h - r - 0.055; return [...pile(0, w * 1.1, 0, body, n), { kind: "ball", r, at: [0, body, 0] }, { kind: "tube", r: 0.012, h: 0.065, at: [0, body + r - 0.01, 0] }]; };
/** Zwei ungleiche Stapel, darüber lehnt ein Band als Pultdach, dahinter eine Rolle als Schornstein */
const shed: House = (w, h, n) => { const deg = 22, low = h * 0.62, high = low + w * 0.5 * tan(deg); return [...pile(-w / 4, w / 2, 0, low, n), ...pile(w / 4, w / 2, 0, high, n + 1), { kind: "box", size: [w / Math.cos((deg * Math.PI) / 180) + 0.03, 0.035, DEEP], at: [0, low + (w / 4) * tan(deg) + 0.012, 0], roll: deg }, { kind: "tube", r: 0.013, h: h * 0.5, at: [-w * 0.22, h * 0.5, -0.02] }]; };

/** Je Straße: Bauart, Mitte und Breite (Anteile der Regalbreite), Höhe (Anteil der erlaubten Höhe) */
type Plan = readonly (readonly [House, number, number, number])[];
const STREETS: readonly Plan[] = [
  [[gable, 0.09, 0.19, 0.6], [spire, 0.28, 0.13, 1], [lit, 0.5, 0.27, 0.7], [shed, 0.73, 0.18, 0.55], [gable, 0.92, 0.17, 0.72]],
  [[lit, 0.12, 0.25, 0.62], [shed, 0.34, 0.17, 0.5], [gable, 0.52, 0.18, 0.76], [spire, 0.71, 0.14, 1], [gable, 0.9, 0.2, 0.56]],
  [[shed, 0.09, 0.18, 0.5], [gable, 0.28, 0.19, 0.72], [dome, 0.5, 0.21, 1], [lit, 0.75, 0.26, 0.64], [gable, 0.94, 0.14, 0.5]],
  [[gable, 0.08, 0.16, 0.72], [gable, 0.24, 0.16, 0.55], [lit, 0.45, 0.25, 0.7], [spire, 0.66, 0.13, 1], [shed, 0.86, 0.22, 0.6]],
];
/** Alles, was auf diesem Regal liegt, im Raum gemessen. Jeder Stapel liegt parallel zur Rückwand, dann ist sein Umriss dort am klarsten */
export function cityOf(shelf: Shelf): Piece[] {
  const i = SHELVES.indexOf(shelf), plan = STREETS[(i * 3 + (i > 5 ? 1 : 0)) % STREETS.length]!, flip = i % 2 === 1, a = (shelf.turn * Math.PI) / 180, long = shelf.wide * 0.94, across = Math.cos(a) * shelf.wide * 1.04;
  return plan.flatMap(([house, x, wide, high], k) => {
    const along = (flip ? 0.5 - x : x - 0.5) * long, [ox, oz] = [shelf.at[0] + along * Math.cos(a), shelf.at[1] - along * Math.sin(a)];
    return house(wide * across, high * shelf.high, i * 7 + k).map((p) => ({ ...p, at: [ox + p.at[0], TOP + p.at[1], oz + p.at[2]] }) as Piece);
  });
}
