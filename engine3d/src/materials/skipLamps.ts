// Rechnet eine Lampe nur dort, wo sie etwas beiträgt: nicht bei Stärke 0, nicht auf abgewandten Flächen (außer bei dunklen
// Figuren, night.ts), nicht außer Reichweite und nicht neben dem Kegel. Der Schatten wird mit übersprungen, three verrechnet ihn mit der Lichtfarbe, und die
// entsteht erst im Zweig. Das Bild bleibt gleich. Die Bedingung ist ein Wert im Shader, neue Programme braucht sie nie.
import type { Light, Node, NodeMaterial } from "three/webgpu";
import { If, lightTargetDirection, normalView, vec3 } from "three/tsl";

type F = Node<"float">;
type Yes = Node<"bool">;
type V3 = Node<"vec3">;
type Sum = { assign(n: unknown): void };
// Was three 0.188 an Lampen übergibt (nodes/lighting/{AnalyticLightNode,PointLightNode,SpotLightNode}.js), die Typen kennen es nicht.
type LampNode = { light: Light; colorNode: V3; baseColorNode: V3 | null; cutoffDistanceNode?: F; coneCosNode?: F; getLightVector(builder: unknown): V3 };
type Input = { lightDirection: V3; lightNode?: LampNode };
type Builder = { context: { reflectedLight: { directDiffuse: Sum; directSpecular: Sum } } };
/** `litFromBehind`: Ist es wahr, zählt eine Lampe auch dort, wo die Fläche ihr abgewandt ist. Alles andere gilt weiter. */
export type LitFromBehind = { litFromBehind?: Yes };
type Model = LitFromBehind & { clearcoat?: boolean; start(builder: Builder): void; direct(input: Input, builder: Builder): void };

/** Kann die Lampe hier etwas beitragen? Billigstes zuerst. Der Glanz des gebackenen Lichts hat keine `lightNode`. */
function contributes({ lightDirection, lightNode }: Input, builder: Builder, behind?: Yes) {
  const toward = normalView.dot(lightDirection).greaterThan(0), facing = behind ? toward.or(behind) : toward;
  if (!lightNode) return facing;
  // Mit Schatten ist `colorNode` schon Farbe mal Schatten, `baseColorNode` die Farbe allein.
  const { baseColorNode, colorNode, cutoffDistanceNode: range, coneCosNode: cone, light } = lightNode, color = baseColorNode ?? colorNode;
  let on = color.r.add(color.g).add(color.b).greaterThan(0).and(facing);
  if (range) on = on.and(range.lessThanEqual(0).or(lightNode.getLightVector(builder).length().lessThan(range)));
  if (cone) on = on.and(lightDirection.dot(lightTargetDirection(light) as V3).greaterThan(cone));
  return on;
}

/** `lighting` ist das frische Lichtmodell eines Materials, noch vor dem Aufbau. Wer `direct` selbst ersetzt, tut es vorher: Was
 *  außerhalb des Zweigs nach der Lichtfarbe fragt, lässt three den Schatten dort ein zweites Mal rechnen, und zwar immer. */
export function skipLamps(lighting: ReturnType<NodeMaterial["setupLightingModel"]>): void {
  const model = lighting as unknown as Model;
  if (model.clearcoat) return; // Klarlack hat eine eigene Normale, eine abgewandte Fläche kann dort noch glänzen.
  const start = model.start.bind(model), direct = model.direct.bind(model);
  model.start = (builder) => {
    // Falle: Die Summen müssen vor dem ersten Zweig entstehen. Sonst setzt three sie in jedem Zweig neu auf 0, und von allen
    // Lampen bleibt nur die letzte. Das geschieht, sobald ein Durchgang mehrere Ziele hat wie der Hauptpass. `start` rechnet in 0.188 schon alle Lampen ab, danach ist es zu spät.
    const { directDiffuse, directSpecular } = builder.context.reflectedLight;
    directDiffuse.assign(vec3(0)); directSpecular.assign(vec3(0));
    start(builder);
  };
  model.direct = (input, builder) => {
    If(contributes(input, builder, model.litFromBehind), () => { direct(input, builder); });
  };
}
