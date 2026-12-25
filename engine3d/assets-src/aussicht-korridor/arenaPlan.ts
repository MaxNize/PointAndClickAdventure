// Maße des Rings um das Incendium, für den Bau auf dem Vorplatz (src/hauptspiel/forecourt/arena.ts) und für die gemalten Aussichten
// der Akademie (ring.ts). Sie liegen hier, weil Assets nur Quellen unter assets-src lesen: Sonst baut die CI sie nach einer Änderung nicht neu.
const clamp = (x: number): number => Math.min(1, Math.max(0, x));

/** Außenmaß, Zahl der Joche, Fuß über dem Meer der Kulisse, Neigung der Mauer nach innen (m je m Höhe) */
export const ARENA = { radius: 78, bays: 48, foot: -1, lean: 0.07 } as const;
/** Geschoss: Unter- und Oberkante, halbe Öffnung, Kämpfer, Spitze des Bogens (1 rund, größer spitz), Tiefe */
export type Storey = { low: number; high: number; half: number; spring: number; point: number; deep: number };
export const STOREYS: readonly Storey[] = [
  { low: 0, high: 9.6, half: 3.3, spring: 4.6, point: 1.3, deep: 2.4 },
  { low: 9.6, high: 17, half: 3.2, spring: 12.4, point: 1.15, deep: 2 },
  { low: 17, high: 23, half: 3.2, spring: 18.7, point: 1, deep: 1.6 },
];
/** Was noch steht: Winkel (0 zum Platz, größer nach rechts) und Geschosse. Rechts steht die Sonne, dort ist der Ring am niedrigsten. */
const PROFILE: readonly (readonly [angle: number, storeys: number])[] = [[-2, 3], [-1, 3], [-0.93, 2.45], [-0.8, 3], [-0.42, 3], [-0.34, 2.6], [-0.2, 2], [0.08, 2], [0.15, 1.5], [0.27, 2], [0.5, 2], [0.57, 1.35], [0.7, 1.1], [0.84, 2], [1.02, 2], [1.1, 1.6], [2, 1.7]];

/** Wie viele Geschosse an diesem Winkel noch stehen, als Zahl mit Bruch. Zwischen den Stellen läuft die Kante gerade. */
export function standing(a: number): number {
  const all = PROFILE, n = Math.max(1, all.findIndex(([at]) => at > a)), [x0, s0] = all[n - 1]!, [x1, s1] = all[n]!;
  return s0 + (s1 - s0) * clamp((a - x0) / (x1 - x0));
}
/** Joche mit einem Feuer auf der Mauerkrone und einer Wache daneben */
export const POSTS: readonly number[] = [-9, -1, 3, 7];
