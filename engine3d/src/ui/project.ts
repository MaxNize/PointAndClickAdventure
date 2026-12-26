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

export type Block = { left: number; right: number; top: number; bottom: number };
/** Weicht Knöpfen und Inventar seitlich zur Bildmitte aus. Auf den letzten `RAMP` Einheiten darunter gleitet die Blase schon hinüber, sonst spränge sie, wenn die Kamera fährt. */
const RAMP = 48;
export function clearOf(at: { left: number; top: number }, bubble: Size, blocks: readonly Block[], view: Size): { left: number; top: number } {
  const unit = bubbleScale(view), gap = BUBBLE.gap * unit;
  const left = blocks.reduce((x, b) => {
    const right = b.left + b.right > view.width, want = right ? Math.min(x, b.left - gap - bubble.width) : Math.max(x, b.right + gap), near = clamp((b.bottom + gap - at.top) / (RAMP * unit) + 1, 0, 1);
    return x + (want - x) * near * near * (3 - 2 * near);
  }, at.left);
  return { left: clamp(left, 0, Math.max(0, view.width - bubble.width)), top: at.top };
}

/** Breiteste Blase in Einheiten. Zwischen Inventar und Knöpfen ist in Full HD gut 1300 frei. */
const WIDE = 1200;
/** Größte Breite, bis zu der die Blase umbrechen darf: die übliche, solange sie damit über `head` ins Bild passt. `roof`: oberster Platz */
export function widthOver(head: { y: number }, bubble: Size, roof: number, blocks: readonly Block[], view: Size): number {
  const unit = bubbleScale(view), usual = BUBBLE.maxWidth * unit, gap = BUBBLE.gap * unit;
  if (head.y - gap - bubble.height >= roof) return usual;
  const onRight = (b: Block) => b.left + b.right > view.width, from = Math.max(0, ...blocks.filter((b) => !onRight(b)).map((b) => b.right)), to = Math.min(view.width, ...blocks.filter(onRight).map((b) => b.left));
  return Math.max(usual, Math.min(WIDE * unit, to - from - 2 * gap));
}

/** Kleinste Breite zwischen `usual` und `most` mit so wenig Zeilen wie bei `most`: Jede Zeile weniger gibt mehr vom Kopf frei. Spart auch `most` keine Zeile, bleibt es bei `usual`. */
export function fewestLines(heightAt: (width: number) => number, usual: number, most: number): number {
  const low = heightAt(most);
  if (most <= usual || low >= heightAt(usual)) return usual;
  let short = usual, enough = most;
  while (enough - short > 1) { const middle = (short + enough) / 2; if (heightAt(middle) <= low) enough = middle; else short = middle; }
  return enough;
}

/** Hebt die Blase über Köpfe neben dem Sprecher, höchstens um `LIFT` Einheiten: Wer weit darüber steht, zählt nicht. Der Hub wächst mit der Überdeckung, damit nichts springt. */
const LIFT = 90, WIDE_HEAD = 90, SOFT = 40;
export function overHeads(at: { left: number; top: number }, bubble: Size, heads: readonly { x: number; y: number }[], view: Size): { left: number; top: number } {
  const unit = bubbleScale(view), half = WIDE_HEAD * unit;
  const lift = heads.reduce((most, { x, y }) => {
    const need = at.top + bubble.height + (BUBBLE.gap / 2) * unit - y, over = Math.min(at.left + bubble.width, x + half) - Math.max(at.left, x - half);
    return need > LIFT * unit ? most : Math.max(most, need * clamp(over / (SOFT * unit), 0, 1));
  }, 0);
  return { left: at.left, top: Math.max(0, at.top - lift) };
}

/** Wie viel von den Köpfen die Blase verdeckt (Fläche in Punkten). Ein Kopf gilt als Quadrat unter seinem Punkt, so breit wie beim Ausweichen. */
export function covered(at: { left: number; top: number }, bubble: Size, heads: readonly { x: number; y: number }[], view: Size): number {
  const half = WIDE_HEAD * bubbleScale(view), shared = (from: number, to: number, a: number, b: number) => Math.max(0, Math.min(to, b) - Math.max(from, a));
  return heads.reduce((sum, { x, y }) => sum + shared(at.left, at.left + bubble.width, x - half, x + half) * shared(at.top, at.top + bubble.height, y, y + 2 * half), 0);
}

/** Stelle der Spitze ab der linken Kante, `undefined`, wenn der Kopf nicht unter der Blase liegt. */
export function tailAt(head: { x: number; y: number }, at: { left: number; top: number }, bubble: Size): number | undefined {
  const x = head.x - at.left, edge = Math.min(28, bubble.width / 4);
  return x < 0 || x > bubble.width || head.y < at.top + bubble.height ? undefined : clamp(x, edge, bubble.width - edge);
}
