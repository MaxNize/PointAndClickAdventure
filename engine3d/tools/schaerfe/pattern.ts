// Wie groß ist ein Punkt des feinsten Musters, das man auf einer Oberfläche sieht? Reine Rechnung, läuft im Browser und in Node.

/**
 * Ohne Zeichnung auf der Fläche: durchsichtig, leuchtend, Himmel, reine Farbe. Figuren haben eigene Regeln (docs/figuren-bauen.md).
 * Ganze Familien nur bei Glas, Leuchtendem und Figuren. Sonst gilt der genaue Name: `bild-fels` und `wasser-schnee` sind deckend und
 * haben Korn, sie heißen nur so. Ein neues `bild-…` wird damit von selbst gemessen.
 */
export const SKIP = /^(?:(?:glas|leuchten|figur)(?:-.*)?|schnitt|wasser|himmel|bild)$/;
/** Millimeter je Bildpunkt, in denen gemessen wird: von der Nahaufnahme bis zum Fels, der über 30 m entfernt steht. Feines blendet mit der Entfernung aus (`sharp`), dann zählt das Gröbere. */
export const FOOTPRINTS = [0.5, 1, 2, 3, 4, 6, 8, 12, 16, 24, 32] as const;
/** Ab diesem Unterschied zur Nachbarschaft sieht man eine Zeichnung (Webersches Gesetz, rund 1 % der Helligkeit). */
const VISIBLE = 0.01;
/** Blockgrößen in Punkten, jede Verdopplung mit drei Stufen. */
export const STEPS = [1, 1.26, 1.59].flatMap((k) => [1, 2, 4, 8, 16, 32, 64].map((b) => Math.round(b * k))).filter((b, i, all) => all.indexOf(b) === i && b <= 96).sort((a, b) => a - b);
/**
 * Wächst der Unterschied mit dem Abstand schneller als mit dieser Potenz, ist die Fläche dort nur ein weicher Übergang. Ein
 * unscharfes Bild hat überall 1 (doppelter Abstand, doppelter Unterschied), ein Korn oberhalb seiner Größe nahe 0.
 */
const SMOOTH = 0.4;
/** Geeicht an Rauschen bekannter Körnung (Test): Die Schwelle fällt bei zwei Dritteln eines Rauschpunkts. */
const GRAIN = 1.5;

/** Unterschied benachbarter Blöcke, geteilt durch die mittlere Helligkeit, je Blockgröße. Median: Eine scharfe Fuge macht die wolkige Platte daneben nicht scharf. */
export function contrasts(values: Float32Array, size: number, axis: "x" | "y"): number[] {
  const mean = values.reduce((s, v) => s + v, 0) / values.length, sums = new Float64Array(size + 1);
  const all = STEPS.map((): number[] => []);
  for (let line = 0; line < size; line += 4) {
    for (let k = 0; k < size; k++) sums[k + 1] = sums[k]! + (axis === "x" ? values[line * size + k]! : values[k * size + line]!);
    STEPS.forEach((b, n) => { for (let i = 0; i + 2 * b <= size; i += b) all[n]!.push(Math.abs(sums[i + 2 * b]! - 2 * sums[i + b]! + sums[i]!) / b); });
  }
  return all.map((c) => c.sort((p, q) => p - q)[c.length >> 1]! / mean);
}

/**
 * Bildpunkte je Musterpunkt: die kleinste Blockgröße, bei der man einen Unterschied sieht und er bis zur doppelten Größe kaum
 * noch wächst. 0 = keine Zeichnung bis zur größten Blockgröße.
 */
export function finestPoint(contrast: readonly number[]): number {
  let before: { b: number; power: number } | undefined;
  for (const [i, b] of STEPS.entries()) {
    const twice = STEPS.findIndex((other) => other >= b * 2);
    if (twice < 0) break;
    const power = Math.log(contrast[twice]! / contrast[i]!) / Math.log(STEPS[twice]! / b);
    // Zwischen zwei Blockgrößen geradlinig, sonst spränge das Maß von 1 auf 2
    if (contrast[i]! >= VISIBLE && power < SMOOTH) return before ? +(GRAIN * (before.b + ((b - before.b) * (before.power - SMOOTH)) / (before.power - power))).toFixed(1) : b;
    before = { b, power };
  }
  return 0;
}

export type Points = Record<string, /** Bildpunkte je Musterpunkt für jede Größe aus `FOOTPRINTS`, feinere Richtung */ readonly number[]>;
/** Bildpunkte je Musterpunkt, wenn ein Bildpunkt `mm` Millimeter abdeckt. Dazwischen gemischt, ganz nah wächst der Punkt mit. */
export function pointAt(points: readonly number[], mm: number): number {
  if (mm <= FOOTPRINTS[0]) return (points[0]! * FOOTPRINTS[0]) / mm;
  const i = FOOTPRINTS.findIndex((f) => f >= mm);
  if (i < 0) return points.at(-1)!;
  const from = FOOTPRINTS[i - 1]!, t = Math.log(mm / from) / Math.log(FOOTPRINTS[i]! / from);
  return points[i - 1]! * (1 - t) + points[i]! * t;
}
