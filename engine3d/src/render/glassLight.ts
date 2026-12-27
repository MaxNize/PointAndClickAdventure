// Licht durch buntes Glas: Eine Lampe scheint durch ein Fenster, das als kleines Farbbild daneben liegt. Für jeden Punkt im Raum
// gilt die Farbe dort, wo die Linie zur Lampe das Fenster trifft, im Dunst (shafts.ts) wie auf Flächen (features/light/slots.ts).
// Neben dem Fenster und davor bleibt das Licht, wie es ist: Der Rand des Bilds ist weiß und setzt sich nach außen fort.
// Ohne Glas ist das Bild ein weißer Punkt. An der Tür wechselt deshalb nur eine Bindung, nie ein Programm.
import { DataTexture, LinearFilter, Matrix4, SRGBColorSpace, Vector3, type Light, type Node, type Object3D, type TextureNode } from "three/webgpu";
import { int, texture, uniform, vec3, vec4 } from "three/tsl";

export type Glass = {
  map: DataTexture;
  /** Unten links in der Scheibe: x nach rechts, y nach oben, z quer dazu */
  corner: Object3D;
  /** Breite und Höhe in Metern */
  size: readonly [number, number];
};

/** `rgba`: Zeilen von unten nach oben, sRGB */
export function glassMap(rgba: Uint8Array, width: number, height: number): DataTexture {
  const map = new DataTexture(rgba, width, height);
  map.colorSpace = SRGBColorSpace;
  map.magFilter = map.minFilter = LinearFilter;
  map.needsUpdate = true;
  map.name = "Glas";
  return map;
}
const CLEAR = glassMap(new Uint8Array([255, 255, 255, 255]), 1, 1);

const worn = new WeakMap<Light, Glass>(), covered = new WeakSet<Light>(), at = new Vector3(), toCorner = new Matrix4();
export function wearGlass(lamp: Light, glass: Glass | undefined): void { covered.delete(lamp); if (glass) worn.set(lamp, glass); else worn.delete(lamp); }
/** Auf dem Platz dieser Lampe brennt gerade eine andere (`seat`), deren Licht nicht durch das Glas kommt: Es bleibt dran und wirkt nicht. */
export function coverGlass(lamp: Light, on: boolean): void { if (on) covered.add(lamp); else covered.delete(lamp); }
/** Das Glas, das gerade wirkt */
export const glassOf = (lamp: Light): Glass | undefined => (covered.has(lamp) ? undefined : worn.get(lamp));

/**
 * Punkt → Stelle im Bild, als x/w und y/w. w ist 1 in der Scheibe, dahinter größer, zwischen Lampe und Scheibe kleiner. Ohne Glas ist
 * w überall 0. `space`: Achsen, in denen die Punkte stehen, sonst die der Welt.
 */
export function intoGlass(out: Matrix4, lamp: Light, space?: Matrix4): Matrix4 {
  const glass = glassOf(lamp);
  if (!glass) return out.set(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0);
  toCorner.copy(glass.corner.matrixWorld).invert();
  const { x, y, z } = at.setFromMatrixPosition(lamp.matrixWorld).applyMatrix4(toCorner), [w, h] = glass.size;
  out.set(1 / w, 0, -x / (w * z), 0, 0, 1 / h, -y / (h * z), 0, 0, 0, 0, 0, 0, 0, -1 / z, 1).multiply(toCorner);
  return space ? out.multiply(space) : out;
}

/** Farbe einer Lampe an einem Punkt. Gehört zu einem festen Programm und nimmt nacheinander das Glas verschiedener Lampen. */
export class GlassTint {
  readonly map = texture(CLEAR) as TextureNode;
  readonly into = uniform(new Matrix4());
  take(lamp: Light, space?: Matrix4): void {
    intoGlass(this.into.value, lamp, space);
    this.map.value = glassOf(lamp)?.map ?? CLEAR;
  }
  over(point: Node<"vec3">): Node<"vec3"> {
    const p = this.into.mul(vec4(point, 1)).toVar(), color = this.map.sample(p.xy.div(p.w.max(1))).level(int(0)).rgb;
    return p.w.greaterThan(1).select(color, vec3(1)) as unknown as Node<"vec3">;
  }
}
