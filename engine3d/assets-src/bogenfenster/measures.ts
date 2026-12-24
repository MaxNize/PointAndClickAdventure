// Maße des Bogenfensters, raumfest in Metern (Ursprung = Ecke hinten links). Hülle und Fenster benutzen dieselben Zahlen,
// damit Loch und Laibung aufeinander passen. Rohre und Hülle lesen hier auch, wie weit der Bogen reicht.
import { archway } from "../stilprobe/bricks.ts";

export const ARCH = { x: 4.8, width: 2.6, sill: 2.45, spring: 3.4, crown: 3.85, depth: 0.4, ring: 0.235 } as const;
export const windowHole = () => archway(ARCH.x, ARCH.width, ARCH.sill, ARCH.spring, ARCH.crown);
