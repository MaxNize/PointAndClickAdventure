// Farbbild einer bunten Scheibe, für das Licht, das hindurchfällt (`glass` an einer Lampe, src/features/light/glass.ts). Rechnet je
// Bildpunkt dieselbe Funktion, mit der das Asset sein Glas bemalt. Reist als Angabe an einem Marker mit in die GLB.
// Einbinden: import { stained } from "../kit/stained.ts" (kein Teil von `kit`, wie mend.ts).
import { Color, SRGBColorSpace, type Object3D } from "three";
import type { V2, V3 } from "./solid.ts";
import type { Kit } from "./types.ts";

/** Anteil des Lichts, der durchkommt, je Farbe, linear */
export type Through = readonly [number, number, number];
/** Farbe an einem Punkt der Scheibe. `undefined`: Dort ist kein Glas, das Licht bleibt, wie es ist. */
export type GlassColor = (x: number, y: number) => Through | undefined;
export type Pane = { /** Ecke unten links */ at: V3; /** Breite und Höhe in m */ size: V2; /** Bildpunkte in der Breite, höchstens 256 */ width?: number };

/** Der äußerste Rand ist weiß: Er setzt sich neben der Scheibe fort. */
export function stained(kit: Kit, name: string, color: GlassColor, { at, size, width = 256 }: Pane): Object3D {
  const height = Math.round((width * size[1]) / size[0]), bytes = new Uint8Array(width * height * 3).fill(255), c = new Color();
  for (let j = 1; j < height - 1; j++) for (let i = 1; i < width - 1; i++) {
    const rgb = color(at[0] + ((i + 0.5) / width) * size[0], at[1] + ((j + 0.5) / height) * size[1]);
    if (!rgb) continue;
    c.setRGB(...(rgb as [number, number, number])).getRGB(c, SRGBColorSpace);
    [c.r, c.g, c.b].forEach((v, k) => { bytes[(j * width + i) * 3 + k] = Math.round(Math.min(1, Math.max(0, v)) * 255); });
  }
  const marker = kit.marker("anchor", name, at);
  marker.userData.glass = { size, width, height, rgb: Buffer.from(bytes).toString("base64") };
  return marker;
}
