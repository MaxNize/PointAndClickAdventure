// Mischt die Schichten einer Lichtdatei: `Σ Gewicht · Farbe · Schicht`, je einmal für die Werte je Ecke und für die Karte. Der
// Hauptpass liest nur das Ergebnis und kostet deshalb gleich viel, egal wie viele Schichten es gibt. Neu gemischt wird nur,
// wenn sich ein Gewicht oder eine Farbe ändert. Heraus kommen Farbe und Hauptrichtung, wie shape.ts sie braucht, die Richtung in Weltachsen.
// Gemischt wird mit einem Programm für alle Räume (mixProgram.ts) in die Ziele des Raumplatzes (seatLight.ts).
import { Matrix4, type DataArrayTexture, type RenderTarget, type WebGPURenderer } from "three/webgpu";
import type { Rgb } from "../../world/palettes.ts";
import { LIGHT_WIDTH, type LightFile } from "./lightFile.ts";
import { layerPair, MAX_LAYERS, mixProgram, type MixJob } from "./mixProgram.ts";
import type { SeatLight } from "./seatLight.ts";

export type Mixer = {
  /** Stärke einer Schicht, Vorgabe 1 */
  set(layer: string, weight: number): void;
  weights(): readonly number[];
  /** Farbe einer Schicht: Faktor je Kanal, linear, Vorgabe 1. `weights` bleibt davon frei, die Messpunkte färbt tint.ts. */
  tint(layer: string, by: Rgb): void;
  /** Zählt mit jedem geänderten Gewicht und jeder geänderten Farbe hoch */
  readonly version: number;
  /** Bringt die Schichten vor dem ersten Mischen einzeln auf die Grafikkarte, zusammen hielten sie das Bild rund 100 ms an. Ohne das lädt `update` sie in einem Zug. */
  uploading(): Generator<string, void>;
  /** Mischt, falls nötig. `true`: Es hat gemischt. Außerhalb eines Bildes aufrufen. */
  update(): boolean;
  /** Gibt die Schichten frei. Die Ziele gehören dem Platz und bleiben. */
  dispose(): void;
};

type Part = Pick<MixJob, "target" | "large" | "largeCount" | "small" | "smallCount">;
/** Schichten der Werte je Ecke und der Karte. Ohne Karte bleibt ihr Ziel dunkel, sonst stünde dort die des Raums davor. */
function partsOf(file: LightFile, vertices: RenderTarget, map: RenderTarget): Part[] {
  const all = file.layers.length, { base } = file, { size, small: edge } = file.map, smallCount = all - base;
  const single: Part = { target: vertices, large: layerPair(file.data, LIGHT_WIDTH, file.height, all, false), largeCount: all, smallCount: 0 };
  if (!size) return [single, { target: map, largeCount: 0, smallCount: 0 }];
  return [single, { target: map, large: layerPair(file.mapData, size, size, base, false), largeCount: base, ...(smallCount && { small: layerPair(file.smallData, edge, edge, smallCount, true) }), smallCount }];
}

function uploadLayer(renderer: Pick<WebGPURenderer, "initTexture">, t: DataArrayTexture, layer: number): void {
  t.addLayerUpdate(layer);
  t.needsUpdate = true;
  renderer.initTexture(t);
}

/** `seat`: schon auf diese Datei eingerichtet (`sit`). `toWorld`: Lage des Raums in der Welt */
export function createMixer(renderer: Pick<WebGPURenderer, "getRenderTarget" | "setRenderTarget" | "initTexture">, file: LightFile, seat: Pick<SeatLight, "vertices" | "map">, toWorld = new Matrix4()): Mixer {
  if (file.layers.length > MAX_LAYERS) throw new Error(`bake.layers-full: „${file.room}“ hat ${file.layers.length} Schichten, es gibt Platz für ${MAX_LAYERS}`);
  const values = file.layers.map(() => 1), tints = file.layers.map((): Rgb => [1, 1, 1]), place = toWorld.clone(), parts = partsOf(file, seat.vertices, seat.map), textures = parts.flatMap(({ large = [], small = [] }) => [...large, ...small]);
  let dirty = true, uploaded = false, version = 0;
  const indexOf = (layer: string) => {
    const i = file.layers.indexOf(layer);
    if (i < 0) throw new Error(`bake.layer-unknown: „${file.room}“ hat keine Schicht „${layer}“. Es gibt: ${file.layers.join(", ")}`);
    return i;
  };
  const changed = () => { dirty = true; version++; };
  return {
    get version() { return version; },
    weights: () => values,
    set(layer, weight) {
      const i = indexOf(layer);
      if (values[i] === weight) return;
      values[i] = weight;
      changed();
    },
    tint(layer, by) {
      const i = indexOf(layer);
      if (tints[i]!.every((v, c) => v === by[c])) return;
      tints[i] = [...by];
      changed();
    },
    *uploading() {
      if (!uploaded) for (const t of textures) for (let layer = 0; layer < t.image.depth; layer++) { uploadLayer(renderer, t, layer); yield "Licht: Schicht"; }
    },
    update() {
      if (!dirty) return false;
      dirty = false;
      for (const part of parts) mixProgram(renderer).draw({ ...part, weights: values, tints, toWorld: place });
      // Die Schichten liegen jetzt auf der Grafikkarte, im Arbeitsspeicher braucht sie niemand mehr.
      if (!uploaded) { for (const t of textures) (t.image as { data: unknown }).data = null; uploaded = true; }
      return true;
    },
    dispose() { for (const t of textures) t.dispose(); },
  };
}
