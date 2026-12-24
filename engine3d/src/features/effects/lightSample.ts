// Licht an einem Punkt des Raums, einmal je Bild auf dem Hauptprozessor geschätzt: Umgebung, dazu eine Hauptrichtung mit
// Farbe. Rauch und Dampf rechnen damit statt mit allen Lichtern je Bildpunkt und folgen trotzdem jedem Flackern. Schatten
// kennt die Schätzung nicht.
import { Color, Vector3, type DirectionalLight, type HemisphereLight, type Light, type PointLight, type SpotLight } from "three/webgpu";

export type LightSample = { ambient: Color; key: Color; /** zum Licht, Länge 1 */ direction: Vector3 };

export const createLightSample = (): LightSample => ({ ambient: new Color(0), key: new Color(0), direction: new Vector3(0, 1, 0) });

const weigh = (c: Color) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
const to = new Vector3(), axis = new Vector3(), sum = new Vector3(), tint = new Color();

/** `at` in denselben Koordinaten wie die Lichter. */
export function sampleLights(lights: readonly Light[], at: Vector3, out: LightSample): void {
  out.ambient.setRGB(0, 0, 0);
  out.key.setRGB(0, 0, 0);
  sum.set(0, 0, 0);
  for (const light of lights) {
    if (!light.visible || light.intensity <= 0) continue;
    const kind = light as Light & { isHemisphereLight?: boolean; isAmbientLight?: boolean; isDirectionalLight?: boolean; isPointLight?: boolean; isSpotLight?: boolean };
    tint.copy(light.color).multiplyScalar(light.intensity / Math.PI);
    if (kind.isAmbientLight) { out.ambient.add(tint); continue; }
    if (kind.isHemisphereLight) { out.ambient.add(tint.lerp(axisColor.copy((light as HemisphereLight).groundColor).multiplyScalar(light.intensity / Math.PI), 0.4)); continue; }
    if (kind.isDirectionalLight) to.copy(light.position).sub((light as DirectionalLight).target.position).normalize();
    else if (kind.isPointLight || kind.isSpotLight) {
      const { distance, decay } = light as PointLight;
      to.copy(light.position).sub(at);
      const d = Math.max(0.15, to.length()), edge = distance > 0 ? Math.max(0, 1 - (d / distance) ** 4) ** 2 : 1;
      to.divideScalar(d);
      let share = edge / d ** decay;
      if (kind.isSpotLight) {
        const spot = light as SpotLight;
        const cos = -to.dot(axis.copy(spot.target.position).sub(spot.position).normalize()), outer = Math.cos(spot.angle), inner = Math.cos(spot.angle * (1 - spot.penumbra));
        const x = Math.min(1, Math.max(0, (cos - outer) / Math.max(1e-4, inner - outer)));
        share *= x * x * (3 - 2 * x);
      }
      tint.multiplyScalar(share);
    } else continue;
    out.key.add(tint);
    sum.addScaledVector(to, weigh(tint));
  }
  // Heben sich Richtungen auf, ist das Licht dort diffus: Der Rest zählt zur Umgebung.
  const total = weigh(out.key), clear = total > 0 ? sum.length() / total : 0;
  if (total > 0) out.direction.copy(sum).normalize();
  out.ambient.add(tint.copy(out.key).multiplyScalar(0.5 * (1 - clear)));
  out.key.multiplyScalar(clear);
}
const axisColor = new Color();
