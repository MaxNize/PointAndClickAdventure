// Kennzahlen einer Messreihe. Die Streuung steht als 5.- und 95.-Perzentil daneben, der Median ist gegen Ausreißer fest.
export type Stats = { median: number; mean: number; p5: number; p95: number; n: number };

export function stats(values: readonly number[]): Stats {
  if (!values.length) return { median: NaN, mean: NaN, p5: NaN, p95: NaN, n: 0 };
  const sorted = [...values].sort((a, b) => a - b);
  const at = (q: number) => {
    const i = q * (sorted.length - 1), low = Math.floor(i);
    return sorted[low] + (sorted[Math.min(low + 1, sorted.length - 1)] - sorted[low]) * (i - low);
  };
  return { median: at(0.5), mean: values.reduce((a, b) => a + b, 0) / values.length, p5: at(0.05), p95: at(0.95), n: values.length };
}
