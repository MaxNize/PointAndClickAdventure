// Was vom Ring am Abendplatz noch steht, raumfest in Metern: links ein Stumpf, rechts vier Joche, die zur Seite hin niedriger werden. Der Umriss
// gegen den Himmel entsteht aus `rise`: Bis zu dieser Höhe liegen noch Steine.
import type { Frame } from "../platz-ring/masonry.ts";

/** Fuß im Boden hinter dem Kamm des Kraters, dort liegt die Erde bei y −1,4 */
export const FOOT = -2.4, GROUND = -1.4;
/** Höher steht kein Stein mehr. */
export const CEILING = 9;
/** Geschosse des alten Rings: Unterkante, Oberkante, halbe Öffnung, Kämpfer, wie spitz der Bogen ist, Tiefe der Mauer. Vom dritten stehen nur Pfeiler. */
export const STOREYS = [
  { low: GROUND, high: 4.4, half: 1.75, spring: 1.55, point: 1.04, deep: 1.9 },
  { low: 4.4, high: 7.5, half: 1.15, spring: 5.3, point: 1.04, deep: 1.6 },
  { low: 7.5, high: 10.9, half: 1.05, spring: 8.9, point: 1.04, deep: 1.3 },
] as const;

type Post = readonly [x: number, z: number];
/** Stufen von links nach rechts: bis zu welcher Stelle quer im Joch, wie hoch */
type Rise = readonly (readonly [until: number, high: number])[];
export type Bay = { from: Post; to: Post; rise: Rise };
/** Mitten der Pfeiler. Der zweite steht in der Ansicht auf Gutta genau zwischen den beiden Köpfen, hinter jedem Kopf ist ein Bogen offen. */
export const POSTS: readonly Post[] = [[14.5, -30.6], [19.3, -29.9], [24.1, -28.9], [28.8, -27.4], [33.2, -25.4]];
const GONE = -9, DOWN = 99;
/** Vom ersten Joch hängt nur noch der halbe Bogen am Pfeiler, das zweite steht am höchsten. */
export const RIGHT: readonly Bay[] = [
  { from: POSTS[0]!, to: POSTS[1]!, rise: [[-1.95, 0.1], [-1.4, -0.7], [-0.05, GONE], [0.35, 3.95], [0.75, 4.3], [1.15, 4.9], [1.5, 5.8], [1.8, 7], [2.1, 7.7], [DOWN, 8.34]] },
  { from: POSTS[1]!, to: POSTS[2]!, rise: [[-1.75, 8.62], [-1.2, 8], [-0.9, 7.8], [DOWN, 7.52]] },
  { from: POSTS[2]!, to: POSTS[3]!, rise: [[-1.75, 7.2], [-1.2, 6.7], [-0.8, 6.1], [-0.35, 5.2], [1.4, 4.45], [DOWN, 5.3]] },
  { from: POSTS[3]!, to: POSTS[4]!, rise: [[-1.7, 5.3], [-1.1, 4.6], [-0.5, 4.1], [0.35, 3.85], [1.3, GONE], [1.8, 1.3], [DOWN, 2.3]] },
];
/** Links ein einzelner Pfeiler, an dem auf beiden Seiten noch der Bogen ansetzt */
export const LEFT: readonly Bay[] = [
  { from: [-25.9, -23.1], to: [-21.5, -25.1], rise: [[0.45, GONE], [0.85, 3.6], [1.25, 4], [1.7, 4.9], [DOWN, 5.7]] },
  { from: [-21.5, -25.1], to: [-17.1, -27.1], rise: [[-1.8, 6.4], [-1.2, 5], [-0.75, 4.2], [-0.25, 3.7], [DOWN, GONE]] },
];
/** Seiten, an denen die Mauer abgebrochen ist: von hier aus quer auf sie zu, zwischen diesen Höhen */
export type Flank = { bay: Bay; from: number; way: 1 | -1; low: number; high: number };
export const FLANKS: readonly Flank[] = [
  { bay: RIGHT[0]!, from: -0.9, way: 1, low: 3.45, high: 8.6 }, { bay: RIGHT[1]!, from: 1, way: -1, low: 7.65, high: 8.6 },
  { bay: RIGHT[2]!, from: 2.2, way: -1, low: 5.4, high: 7.4 }, { bay: RIGHT[3]!, from: 1.2, way: -1, low: 2.7, high: 5.4 },
  { bay: LEFT[0]!, from: -1, way: 1, low: 2.9, high: 5.7 }, { bay: LEFT[1]!, from: 1, way: -1, low: 3, high: 6.4 },
];

export const halfOf = ({ from, to }: Bay): number => Math.hypot(to[0] - from[0], to[1] - from[1]) / 2;
/** Rahmen eines Jochs: quer von der Mitte aus, Höhe, nach vorn zur Kamera */
export const frameOf = ({ from, to }: Bay): Frame => {
  const long = Math.hypot(to[0] - from[0], to[1] - from[1]), [x, z] = [(to[0] - from[0]) / long, (to[1] - from[1]) / long], [mx, mz] = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2];
  return (u, v, w) => [mx + x * u - z * w, v, mz + z * u + x * w];
};
export const riseAt = ({ rise }: Bay, u: number): number => (rise.find(([until]) => u <= until) ?? rise.at(-1)!)[1];
