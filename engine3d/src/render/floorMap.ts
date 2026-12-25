// Karte des Bodens: wie stark er an einer Stelle spiegelt. Vorgabe ist überall gleich stark. Hier hängt sich ein, was den Boden mit
// der Zeit ändert, etwa ein Besen, der ihn nass wischt, oder Füße, die matte Spuren hinterlassen.
import { DataTexture, LinearFilter, Vector4, type Node } from "three/webgpu";
import { Fn, If, float, int, texture, uniform } from "three/tsl";

type F = Node<"float">;
type V2 = Node<"vec2">;

const everywhere = new DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
// three schreibt die Art zu filtern fest ins Programm. Mit der Vorgabe (Nearest) läse es auch jede spätere Karte in Treppen.
everywhere.minFilter = everywhere.magFilter = LinearFilter;
everywhere.needsUpdate = true;
/**
 * `image`: Rot 0 (matt) bis 1. Eine andere Textur (`image.value`) mit Farbwerten zwischen 0 und 1 und ein anderer Ausschnitt
 * brauchen kein neues Programm. `area`: Ecke (x, z) und Größe in der Welt, in Metern. `everywhere` stellt die Vorgabe wieder her.
 */
export const floorMap = { image: texture(everywhere), area: uniform(new Vector4(0, 0, 1, 1)), everywhere };

/** Wert der Karte an einem Ort der Welt, gelesen nur, wo `on` über 0 ist */
export const floorStrength = (on: F, at: V2): F => Fn(() => {
  const value = float(1).toVar(), area = floorMap.area as unknown as { xy: V2; zw: V2 };
  If(on.greaterThan(0), () => { value.assign(floorMap.image.sample(at.sub(area.xy).div(area.zw)).level(int(0)).r); });
  return value;
})() as unknown as F;
