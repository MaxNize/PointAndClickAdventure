// Textblase über dem Kopf: reine Rechnung in Fensterpunkten. Breite und Abstand wie im Original (bindSpeech.ts der Engine),
// dort in Einheiten eines 1080 hohen Raums, hier bezogen auf die Fensterhöhe. Die Schrift ist kleiner, Georgia läuft breiter.
export const BUBBLE = { font: 32, maxWidth: 760, gap: 16, stageHeight: 1080, stageWidth: 1920 } as const;

type Size = { width: number; height: number };
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(v, hi));

/** Bildpunkte je Einheit. Bei schmalem Fenster zählt die Breite, damit die Blase hineinpasst. */
export const bubbleScale = (view: Size) => Math.min(view.height / BUBBLE.stageHeight, view.width / BUBBLE.stageWidth * 1.25);

/** Linke obere Ecke der Blase: mittig über `head`, ganz im Fenster. */
export function bubblePlace(head: { x: number; y: number }, bubble: Size, view: Size): { left: number; top: number } {
  return {
    left: clamp(head.x - bubble.width / 2, 0, Math.max(0, view.width - bubble.width)),
    top: clamp(head.y - BUBBLE.gap * bubbleScale(view) - bubble.height, 0, Math.max(0, view.height - bubble.height)),
  };
}

/** Stelle der Spitze ab der linken Kante, `undefined`, wenn der Kopf nicht unter der Blase liegt. */
export function tailAt(head: { x: number; y: number }, at: { left: number; top: number }, bubble: Size): number | undefined {
  const x = head.x - at.left, edge = Math.min(28, bubble.width / 4);
  return x < 0 || x > bubble.width || head.y < at.top + bubble.height ? undefined : clamp(x, edge, bubble.width - edge);
}
