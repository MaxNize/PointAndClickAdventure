// Orte und Größen im Rezeptbuch, einmal für jede Darstellung. Maß ist ein Bildpunkt bei 1920 × 1080. Eine Seite ist
// `PAGE` groß, die Kästen zählen von ihrer linken oberen Ecke. Die Anzeige im Browser setzt sie als CSS (`place`).
import type { CSSProperties } from "react";

export type Box = { x: number; y: number; w: number; h: number; /** Schriftgröße */ size?: number };

export const PAGE = { w: 800, h: 880 } as const;

export const BOXES = {
  star: { x: 20, y: 66, w: 38, h: 38 },
  name: { x: 64, y: 52, w: 690, h: 66, size: 50 },
  picture: { x: 64, y: 142, w: 278, h: 330 },
  summary: { x: 372, y: 142, w: 376, h: 216, size: 32 },
  note: { x: 372, y: 362, w: 376, h: 118, size: 27 },
  ingredients: { x: 64, y: 498, w: 684, h: 216, size: 27 },
  craft: { x: 64, y: 730, w: 278, h: 62, size: 28 },
  held: { x: 372, y: 744, w: 376, h: 36, size: 24 },
  number: { x: 370, y: 826, w: 60, h: 34, size: 24 },
} as const satisfies Record<string, Box>;

/** Kasten als CSS-Variablen, das Stylesheet rechnet sie in Bildpunkte um. */
export const place = (box: Box) => ({ "--x": box.x, "--y": box.y, "--w": box.w, "--h": box.h, "--size": box.size ?? 0 }) as CSSProperties;
