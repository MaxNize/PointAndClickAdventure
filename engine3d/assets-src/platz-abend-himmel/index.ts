// Himmel über dem Abendplatz: ein geschlossenes Rund um den Platz, gemalt in paint.ts. Zwei Fassungen desselben Netzes, Abend und Morgen.
import { BufferAttribute, BufferGeometry } from "three";
import { defineAsset, type V3 } from "../kit/index.ts";
import { evening, morning } from "./paint.ts";
import { bytes } from "./tones.ts";

/** Rund mit Deckel und Boden: Mitte in Augenhöhe, Halbmesser, Höhe und Tiefe ab der Mitte. Es steht hinter dem großen Stein von früher, und die Kamera sieht nur 60 m weit. */
export const DOME = { at: [6, 1.35, 6], r: 51, up: 58, down: 10 } as const;
/** Teilt [from, to] in gleiche Schritte von höchstens `step`. */
const steps = (from: number, to: number, step: number) => { const n = Math.ceil((to - from) / step); return Array.from({ length: n }, (_, i) => from + ((to - from) * i) / n); };
/** Grad zur Seite und in die Höhe. Fein, wo Ansichten hinsehen: Wolken und Dunst liegen flach, deshalb sind die Maschen breit. Unter dem Krater schließt ein Boden. */
const SIDES = [...steps(-180, -78, 8.5), ...steps(-78, 60, 1.5), ...steps(60, 180, 8), 180], HIGHS = [-90, -40, -20, ...steps(-10, -3, 1.75), ...steps(-3, 26, 0.4), ...steps(26, 38, 1.5), ...steps(38, 90, 6.5), 90];

function round(paint: (way: V3) => V3): BufferGeometry {
  const g = new BufferGeometry(), points: number[] = [], normals: number[] = [], colors: number[] = [], index: number[] = [], wide = SIDES.length;
  for (const high of HIGHS) for (const side of SIDES) {
    const a = (side * Math.PI) / 180, b = (high * Math.PI) / 180, way: V3 = [Math.sin(a) * Math.cos(b), Math.sin(b), -Math.cos(a) * Math.cos(b)];
    const far = Math.min(DOME.r / Math.max(1e-6, Math.cos(b)), (high < 0 ? DOME.down : DOME.up) / Math.max(1e-6, Math.abs(way[1])));
    points.push(...way.map((v, i) => DOME.at[i]! + v * far)); normals.push(...way.map((v) => -v)); colors.push(...bytes(paint(way)), 0);
  }
  for (let j = 0; j < HIGHS.length - 1; j++) for (let i = 0; i < wide - 1; i++) {
    const p = j * wide + i, q = p + wide;
    if (j > 0) index.push(p, p + 1, q + 1);
    if (j < HIGHS.length - 2) index.push(p, q + 1, q);
  }
  g.setAttribute("position", new BufferAttribute(Float32Array.from(points), 3)); g.setAttribute("normal", new BufferAttribute(Float32Array.from(normals), 3));
  g.setAttribute("uv", new BufferAttribute(new Float32Array((points.length / 3) * 2), 2)); g.setAttribute("color", new BufferAttribute(Uint8Array.from(colors), 4, true));
  g.setIndex(index);
  g.userData.painted = true;
  return g;
}

export default defineAsset({
  id: "platz-abend-himmel",
  budget: { triangles: 48000, size: [102, 68, 102], tolerance: 1 },
  build(kit) {
    kit.ambient(false);
    const air = (paint: (way: V3) => V3) => kit.mesh(round(paint), "bild", { castShadow: false });
    return kit.group(kit.part("himmel-abend", air(evening(kit.noise))), kit.part("himmel-morgen", air(morning(kit.noise))));
  },
});
