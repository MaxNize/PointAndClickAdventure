// Staub in den Lichtbahnen: Teilchen treiben durch den ganzen Raum und nehmen jedes Licht mit seinem Schatten an. Sichtbar
// ist deshalb nur, was gerade in einem Strahl schwebt, egal wo Fenster und Lampen stehen. `rate` ist die Zahl je m³.
// Der einzige Effekt im Hauptpass: So bekommt er die echten Schatten, und die Punkte sind zu klein, um dort zu stören.
import { AdditiveBlending, InstancedBufferAttribute, InstancedBufferGeometry, LightingModel, Mesh, NodeMaterial, Vector3, type Light, type Node } from "three/webgpu";
import { attribute, cameraWorldMatrix, Fn, modelViewMatrix, modelWorldMatrixInverse, mrt, output, positionGeometry, positionViewDirection, sin, vec3, vec4, float, uniform } from "three/tsl";
import { createRandom } from "./emission.ts";
import { quad } from "./pool.ts";
import type { EffectFactory } from "./types.ts";

/** So stark verdrängt ein heller Punkt den Verlauf der Kantenglättung: mehr flimmert, weniger zieht Striche. Bei der Helligkeit `LEVEL` ist es die Hälfte. */
const FLEETING = 0.3, LEVEL = 0.003;
/** Maske für die Kantenglättung aus der Helligkeit, die der Punkt dem Bild gibt. `most`: Wert für helle Punkte */
export const fleeting = (light: Node<"float">, most: number | Node<"float"> = FLEETING): Node<"float"> => light.div(light.add(LEVEL)).mul(most);

/** Staub streut vor allem nach vorn: Gegen das Licht gesehen leuchtet er, mit dem Licht im Rücken sieht man ihn kaum. */
class DustLighting extends LightingModel {
  override direct(data: Parameters<LightingModel["direct"]>[0]) {
    const { lightNode, lightDirection, lightColor, reflectedLight } = data as unknown as { lightNode?: { light?: Light }; lightDirection: Node<"vec3">; lightColor: Node<"vec3">; reflectedLight: { directDiffuse: { addAssign(n: unknown): void } } };
    // Bahnen zeichnen nur Lichter mit Schatten. Alle anderen hellen den Raum bloß auf und ließen den Staub ringsum funkeln.
    const beam = lightNode?.light?.castShadow ? 1 : 0.05, bright = lightColor.div(lightColor.length().div(8).add(1));
    const g = 0.62, cos = lightDirection.dot(positionViewDirection).negate(), phase = float(1 - g * g).div(float(1 + g * g).sub(cos.mul(2 * g)).pow(1.5));
    reflectedLight.directDiffuse.addAssign(bright.mul(phase.mul(3).add(0.05)).mul(beam));
  }
}
class DustMaterial extends NodeMaterial {
  override setupLightingModel() { return new DustLighting(); }
}

export const dust: EffectFactory = ({ emitter, shading, amount, seed, room }) => {
  const size = new Vector3(...room.max).sub(new Vector3(...room.min)), count = Math.max(1, Math.round(emitter.rate * amount * size.x * size.y * size.z));
  const random = createRandom(seed * 1e6), geometry = new InstancedBufferGeometry(), shape = quad();
  geometry.setIndex(shape.getIndex());
  geometry.setAttribute("position", shape.getAttribute("position"));
  geometry.setAttribute("aMote", new InstancedBufferAttribute(Float32Array.from({ length: count * 4 }, random), 4));
  geometry.instanceCount = count;
  const mote = attribute<"vec4">("aMote", "vec4"), w = mote.w, seconds = shading.time, extent = uniform(size), corner = uniform(new Vector3(...room.min));
  const material = new DustMaterial();
  Object.assign(material, { name: "staub", transparent: true, depthWrite: false, blending: AdditiveBlending, lights: true, fog: false });
  const at = (t: Node<"float">) => {
    // Alles treibt mit derselben trägen Luft, jedes Teilchen kreist dazu in seinem eigenen Takt.
    const drift = vec3(t.mul(0.012), t.mul(w.sub(0.62)).mul(0.03), t.mul(0.008)).div(extent), p = mote.xyz.add(drift).fract();
    const s = w.mul(80), sway = vec3(sin(t.mul(0.31).add(s)), sin(t.mul(0.23).add(s.mul(1.7))), sin(t.mul(0.27).add(s.mul(2.3)))).mul(0.09);
    return corner.add(p.mul(extent)).add(sway);
  };
  // Mindestens gut ein Bildpunkt breit, sonst flimmert er. `gain` gleicht die Fläche aus.
  const place = at(seconds).toVar(), far = modelViewMatrix.mul(vec4(place, 1)).z.negate(), real = w.pow(3).mul(0.0022).add(0.0009), wide = real.max(far.mul(shading.pixel).mul(1.5));
  const gain = real.div(wide).pow(1.2).toVarying();
  material.positionNode = Fn(() => {
    const flat = modelWorldMatrixInverse.mul(cameraWorldMatrix).mul(vec4(positionGeometry.xy.mul(wide), 0, 0)).xyz;
    return place.add(flat);
  })();
  const r = positionGeometry.xy.toVarying().length(), glint = sin(seconds.mul(w.mul(3).add(0.7)).add(w.mul(90))).mul(0.5).add(0.5).pow(2).mul(0.75).add(0.35);
  material.colorNode = vec3(1);
  const strength = gain.mul(glint.toVarying()), seen = output.rgb.dot(vec3(0.2126, 0.7152, 0.0722)).mul(strength);
  material.opacityNode = r.oneMinus().clamp(0, 1).pow(1.3).mul(strength);
  // Die Bewegung (x, y) bleibt die der Fläche dahinter: addiert wird null (Mischung in pipeline.ts). In z steht die Maske, die uncovered.ts weitergibt. Ohne sie
  // hielte die Kantenglättung den Staub für ein Stück ruhende Wand und mittelte ihn dort über 32 Bilder: Aus jedem Punkt würde ein Strich. Sie gilt für das
  // ganze Teilchen gleich, nicht nach seinem weichen Rand, sonst bliebe vom Rand eine Spur.
  material.mrtNode = mrt({ velocity: vec4(0, 0, fleeting(seen), 1) });
  material.alphaTest = 0.004;
  const object = new Mesh(geometry, material);
  object.frustumCulled = false;
  object.receiveShadow = true;
  object.renderOrder = 10;
  return { object, layer: "scene", memory: 0, update() {}, dispose() { geometry.dispose(); material.dispose(); } };
};
