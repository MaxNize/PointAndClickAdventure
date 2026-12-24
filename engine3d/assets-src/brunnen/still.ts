// Unbewegte Skulptur aus Abstandsfunktionen: `kit.sdf.body` ohne Skelett.
import type { BufferGeometry } from "three";
import { Matrix4 } from "three";
import type { Kit } from "../kit/index.ts";
import type { Rig } from "../kit/rig.ts";
import type { BodyOptions } from "../kit/sdf.ts";
import type { Shape } from "../kit/shapes.ts";
import type { V3 } from "../kit/solid.ts";

/** Form und Breite der Kehle zu allem davor. `cut` zieht ab. */
export type Lump = { shape: Shape; k?: number; cut?: boolean };

/** Verschmilzt die Formen zu einem Netz. `middle` liegt etwa in der Mitte, gesucht wird 45 cm um diesen Punkt. */
export function sculpt(kit: Kit, middle: V3, lumps: readonly Lump[], options: BodyOptions): BufferGeometry {
  const stone = { bones: ["stein"], at: () => middle, toBind: () => new Matrix4(), weigh: () => ({ stein: 1 }) } as unknown as Rig;
  const g = kit.sdf.body(stone, lumps.map((l) => ({ ...l, on: "stein" })), { soften: 0, ...options });
  g.deleteAttribute("skinIndex");
  g.deleteAttribute("skinWeight");
  return g;
}

export const lerp3 = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
