// Licht auf Figuren im Vorplatz. Räume ohne `lights.json` leuchten sie wie einen Graukasten gleichmäßig aus, hier sollen sie
// fast schwarz mit einem Saum aus Abendlicht dastehen. Umgestellt wird kurz vor dem Zeichnen, danach steht wieder der alte Wert.
import { Color, Vector3, type DirectionalLight, type HemisphereLight, type Light } from "three/webgpu";
import { SUN } from "./plan.ts";
import { FIGURE } from "./tones.ts";

const RIM = new Color(FIGURE.rim), SKY = new Color(FIGURE.sky), GROUND = new Color(FIGURE.ground), BACK = new Vector3(...SUN);
const RIM_POWER = 5.5, AMBIENT = 0.42;
type Kept = { light: Light; intensity: number; color: Color; ground?: Color; position: Vector3 };

/** `share`: 0 Nacht, 1 voller Abend */
export function duskOn(lights: readonly Light[], share: number): () => void {
  const kept: Kept[] = lights.map((light) => ({ light, intensity: light.intensity, color: light.color.clone(), position: light.position.clone(), ...((light as HemisphereLight).isHemisphereLight && { ground: (light as HemisphereLight).groundColor.clone() }) }));
  let rim = false;
  for (const { light, ground } of kept) {
    if (ground) { light.intensity = AMBIENT * (0.1 + 0.9 * share); light.color.copy(SKY); (light as HemisphereLight).groundColor.copy(GROUND); continue; }
    const sun = light as DirectionalLight, first: boolean = !rim && sun.isDirectionalLight === true && !sun.castShadow;
    light.intensity = first ? RIM_POWER * share : 0;
    if (!first) continue;
    rim = true;
    light.color.copy(RIM);
    light.position.copy(sun.target.position).addScaledVector(BACK, 10);
    light.updateMatrixWorld();
  }
  return () => { for (const { light, intensity, color, ground, position } of kept) { light.intensity = intensity; light.color.copy(color); light.position.copy(position); if (ground) (light as HemisphereLight).groundColor.copy(ground); } };
}
