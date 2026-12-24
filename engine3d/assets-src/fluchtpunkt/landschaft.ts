// „Fluchtpunkt“: die Landschaft hinter dem Rahmen, 40 m tief und im Maßstab 1:1, damit Lio hineingehen kann. Eine einzige Geometrie aus
// Pinselstrichen (`bild`), rundum zu sehen: aus dem Saal Gegenlicht, von innen Abendsonne auf der Gartenmauer. Teile: himmel, boden,
// pappeln, wanderer, mauer. Farben und Schatten kommen aus licht.ts, Maße aus masse.ts.
import type { BufferGeometry } from "three";
import type { Kit } from "../kit/types.ts";
import { Canvas } from "../kit/pinsel.ts";
import { ground } from "./boden.ts";
import { eastSky, west } from "./himmel.ts";
import { wall } from "./mauer.ts";
import { poplars } from "./pappeln.ts";
import { walkers } from "./wanderer.ts";

export { BACK, EYE, GROUND, MAN, OPENING, POPLARS, REAR, WALKERS, WALL } from "./masse.ts";

/** Dreiecke je Teil, für das Budget */
export type Shares = Record<"himmel" | "boden" | "pappeln" | "wanderer" | "mauer", number>;

export function landscape(kit: Kit, shares: Partial<Shares> = {}): BufferGeometry {
  const canvas = new Canvas(), part = (name: keyof Shares, paint: () => void) => { const before = canvas.triangles; paint(); shares[name] = canvas.triangles - before; };
  part("himmel", () => { west(canvas, kit.rng("west")); eastSky(canvas, kit.rng("ost")); });
  part("boden", () => ground(canvas, kit.rng("boden")));
  part("pappeln", () => poplars(canvas, kit.rng("pappeln")));
  part("wanderer", () => walkers(canvas, kit, kit.rng("wanderer")));
  part("mauer", () => wall(canvas, kit.rng("mauer")));
  return canvas.geometry();
}
