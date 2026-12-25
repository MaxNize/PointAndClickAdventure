// Kurve über die Zeit für Belichtung, Balken, Türen und die Zahlen eigener Bausteine (FA-E-41).
import { MathUtils } from "three";

/** `[Zeit (s), Wert]`, die Zeiten wachsen */
export type Keys = readonly (readonly [t: number, value: number])[];

/** Vor dem ersten Punkt gilt dessen Wert, nach dem letzten dessen Wert, dazwischen läuft es an beiden Enden sanft an und aus. */
export function valueAt(keys: Keys, t: number): number {
  const next = keys.findIndex(([at]) => at > t);
  if (next === 0) return keys[0]![1];
  if (next < 0) return keys.at(-1)![1];
  const a = keys[next - 1]!, b = keys[next]!;
  return MathUtils.lerp(a[1], b[1], MathUtils.smoothstep(t, a[0], b[0]));
}
