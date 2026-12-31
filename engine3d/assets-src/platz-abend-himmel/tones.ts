// Farben für alles Gemalte am Abendplatz: Krater, Ring und Himmel lesen sie nur hier. Gemaltes rechnet die Engine in keine Farbwelt um,
// deshalb sind das schon die Töne von Kapitel 3 (`rubedo`): Kupfer im Licht, Umbra im Schatten. Alle Rechnungen laufen linear.
import type { V3 } from "../kit/solid.ts";
import { clamp, smooth } from "../platz-huelle/plan.ts";

const channel = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
/** Farbe aus dem Bild (sRGB) als lineares Licht */
export const lin = (hex: number): V3 => [channel(((hex >> 16) & 255) / 255), channel(((hex >> 8) & 255) / 255), channel((hex & 255) / 255)];
/** Zurück in Bytes, wie sie `bild` und `bild-fels` in der Vertexfarbe erwarten */
export const bytes = (c: V3): V3 => c.map((v) => Math.round(255 * clamp(v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055))) as unknown as V3;
export const mix = (a: V3, b: V3, t: number): V3 => { const k = clamp(t); return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; };

/** Richtung zur Sonne, wie die Lampe `sonne` im Raum: 8,8° hoch, 1° neben der Bildachse */
export const SUN: V3 = [-0.0202, 0.1533, -0.988];
/** Himmel: unten am Horizont, hoch oben, dazu der Schein um die Sonne */
export const SKY = { low: lin(0xc9713f), high: lin(0x5c1f1a), glow: lin(0xffca86), at: [0, 0.1, -0.995] as V3 } as const;
/** Direkte Sonne auf Gemaltem: Farbe mal Stärke */
export const LIGHT: V3 = [4.6, 1.5, 0.56];
/** Schatten: So viel vom Himmel im Rücken der Kamera kommt an, sein Ton ist Umbra. */
export const SHADE: V3 = [0.34, 0.37, 0.4];
/** Dunst in der Ferne: neben der Sonne und zur Seite hin */
export const HAZE = { sun: lin(0xc07a48), side: lin(0x7a4a36) } as const;

/** Wie nah eine Richtung an der Sonne liegt: 1 mitten im Schein, 0 außerhalb */
export const near = (way: V3, reach: number) => 1 - smooth(0, reach, Math.hypot(way[0] - SKY.at[0], way[1] - SKY.at[1], way[2] - SKY.at[2]));
/** Farbe des Himmels in einer Richtung (Länge 1), linear */
export const skyAt = (way: V3): V3 => mix(mix(SKY.low, SKY.high, smooth(0, 0.62, Math.abs(way[1]))), SKY.glow, 0.95 * near(way, 0.5) ** 2);
/** Farbe des Dunstes in einer Richtung */
export const hazeAt = (way: V3): V3 => mix(HAZE.side, HAZE.sun, near(way, 0.8));
