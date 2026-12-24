// Kleine Rechnung mit Tripeln, wie die Felder einer Figur sie enthalten.
export type V3 = readonly [number, number, number];

export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const minus = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const unit = (a: V3): V3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const mix = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
/** Anteil von `a` quer zu `along` (Länge 1). */
export const across = (a: V3, along: V3): V3 => { const s = dot(a, along); return [a[0] - along[0] * s, a[1] - along[1] * s, a[2] - along[2] * s]; };
export const mean = (points: readonly V3[]): V3 => [0, 1, 2].map((k) => points.reduce((s, p) => s + p[k], 0) / points.length) as unknown as V3;
export const pointAt = (data: ArrayLike<number>, i: number): V3 => [data[i * 3], data[i * 3 + 1], data[i * 3 + 2]];
