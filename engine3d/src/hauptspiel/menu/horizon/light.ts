// Licht am Horizont als reine Rechnung: Wo es steht, welche Flanken der Buchstaben es trifft und wie ihr Schatten nach vorn fällt.
// Alles endet in `transform` und `opacity`, die der Browser ohne neues Zeichnen anwendet.

/** `x`: Lage auf der Linie, von der Mitte aus, in Breiten des Namens (-0,5 bis 0,5). `power`: 0 Nacht, 1 volles Abendlicht */
export type Light = { x: number; power: number };
/** Maße im Bild: Breite des Namens, Versalhöhe und Höhe des Bodens unter der Linie, in Bildpunkten */
export type Frame = { width: number; cap: number; ground: number };

/** Wie weit die Spitzen der Buchstaben auf den Betrachter zulaufen: 0 gar nicht, 1 unendlich groß */
const RUSH = 0.7;
/** Höhe des Lichts über dem Boden, in Versalhöhen */
const LIFT = 3.4;
/** Länge des Schattens, in Höhen des Bodens. Über 1 läuft er aus dem Bild. */
const LENGTH = 1.35;

/**
 * Schatten des Namens auf dem Boden. Ein Punkt x, y über der Grundlinie landet bei (x - y · Neigung, y · Länge) / (1 - y · Zug): Das ist
 * genau die Abbildung einer Punktlampe durch eine Lochkamera, deshalb genügt eine einzige Matrix für das ganze Wort.
 */
export function shadowMatrix({ x }: Light, { width, cap, ground }: Frame): string {
  const lean = (x * width) / (LIFT * cap), pull = RUSH / cap, long = (LENGTH * ground * (1 - RUSH)) / cap;
  return `matrix3d(1,0,0,0,${lean.toFixed(4)},${(-long).toFixed(4)},0,${pull.toFixed(6)},0,0,1,0,0,0,0,1)`;
}
/**
 * Wie hell das Licht von links, von rechts und von unten auf einen Buchstaben bei `at` fällt. Wer genau davor steht, ist gegen das Licht
 * gesehen und wird fast schwarz (`against`), sonst verlöre er sich im hellsten Schein.
 */
export function shares({ x, power }: Light, at: number): { left: number; right: number; below: number } {
  const away = at - x, near = 1 / (1 + (away / 0.2) ** 2), side = away / Math.hypot(away, 0.05), against = 1 - 0.72 * Math.exp(-((away / 0.055) ** 2)), all = power * against;
  return { left: all * Math.max(0, side) * (0.62 + 0.38 * near), right: all * Math.max(0, -side) * (0.62 + 0.38 * near), below: all * (0.6 + 0.4 * near) };
}
/** Richtung nach innen (Grad), bei der eine Flanke das Licht voll trifft: Die linke Flanke eines Buchstabens zeigt nach rechts innen. */
export const FACING = { left: 0, right: 180, below: 90 } as const;
export type Side = keyof typeof FACING;
export const SIDES = Object.keys(FACING) as Side[];
/** Anteil 0 bis 1, den eine Flanke aus dieser Richtung bekommt */
export const catches = (turn: number, side: Side): number => Math.max(0, Math.cos(((turn - FACING[side]) * Math.PI) / 180));

const soft = (from: number, to: number, v: number): number => { const k = Math.min(1, Math.max(0, (v - from) / (to - from))); return k * k * (3 - 2 * k); };
/** Wie weit die leuchtende Schrift des Ladens schon zu Gold abgekühlt ist (0 bis 1). Das ist fertig, bevor sie weicht: Halb durchsichtiges Weiß über dem dunklen Namen wäre grau. */
export const cools = (power: number): number => soft(0, 0.3, power);
/** Wie weit sie schon gewichen ist (0 bis 1): Sie geht erst, wenn das Gold der Flanken zu sehen ist. */
export const fades = (power: number): number => soft(0.3, 0.8, power);
/** So nah am Ziel steht das Licht (Anteil), vorher rechnet stage.ts weiter. */
const SETTLED = 0.0006;
/** Ein Bild weiter. `true`: angekommen. `calm`: „Bewegung verringern“, dann wandert das Licht nicht, es geht nur ruhig auf und unter. */
export function advance(now: Light, goal: Readonly<Light>, dt: number, sec: number, calm: boolean): boolean {
  now.x = calm ? goal.x : ease(now.x, goal.x, dt, sec); now.power = ease(now.power, goal.power, dt, sec * 1.6);
  const resting = Math.abs(now.x - goal.x) < SETTLED && Math.abs(now.power - goal.power) < SETTLED;
  if (resting) Object.assign(now, goal);
  return resting;
}
/** Gedämpfte Bewegung ohne Überschwingen, unabhängig von der Bildrate */
export const ease = (from: number, to: number, dt: number, sec: number): number => to + (from - to) * Math.exp((-3 * dt) / sec);
