// Kontrast einer Schriftfarbe auf der Sprechblase, für Tests. Der Grund kommt aus bubble.css, es zählt sein hellster Ton.
import fs from "node:fs";
import path from "node:path";
import { ROOT } from "../../tools/lib/alias.mjs";

/** So viel Kontrast braucht jede Farbe (WCAG 2.2) */
export const LEAST = 4.5;

/** Relative Leuchtdichte nach WCAG 2.2 */
function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function bubbleContrast(hex: string): number {
  const css = fs.readFileSync(path.join(ROOT, "src/ui/styles/bubble.css"), "utf8"), [, top, bottom] = /\.speech-bubble \{[^}]*background: linear-gradient\((#\w{6}), (#\w{6})\)/.exec(css)!;
  return (luminance(hex) + 0.05) / (Math.max(luminance(top!), luminance(bottom!)) + 0.05);
}
