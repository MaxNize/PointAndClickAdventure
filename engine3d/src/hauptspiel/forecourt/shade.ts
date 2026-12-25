// Schattenkasten, der mit dem Gefährt mitläuft. Er rückt nur um ganze Bildpunkte der Karte weiter, sonst zittern die Ränder.
// Weil das Licht flach steht, genügt ein niedriger Kasten: Der Schatten bleibt über seine ganze Länge im selben Ausschnitt der
// Karte. Er ist breiter als das Gefährt und reicht weiter nach rechts, damit am Ziel auch die Figuren lange Schatten werfen.
import { DirectionalLight, DepthTexture, Matrix4, Object3D, Vector3, type Node, type ShadowNode, type TextureNode } from "three/webgpu";
import { float, ivec2, saturate, shadow, texture, uniform, vec4 } from "three/tsl";
import { as, type F, type V3 } from "./air.ts";
import { SUN } from "./plan.ts";

const WIDE = 17, HIGH = 6, ACROSS = 2048, SIZE = 1024, BACK = 40, REACH = 150;
/** So weit liegt die Mitte des Kastens vor dem Gefährt (m) */
const AHEAD = 4.4;
type Inner = ShadowNode & { shadowMap: { depthTexture: DepthTexture } | null };

export function createShade() {
  const lamp = new DirectionalLight(0xffffff, 1), { camera, mapSize } = lamp.shadow, target = new Object3D();
  lamp.castShadow = true;
  lamp.target = target;
  mapSize.set(ACROSS, SIZE);
  Object.assign(camera, { left: -WIDE / 2, right: WIDE / 2, bottom: -HIGH / 2, top: HIGH / 2, near: 1, far: BACK + REACH });
  camera.updateProjectionMatrix();
  lamp.shadow.radius = 2.5; lamp.shadow.bias = -0.0002;
  const node = shadow(lamp) as unknown as Inner;
  const light = new Vector3(...SUN), right = new Vector3(0, 1, 0).cross(light).normalize(), up = light.clone().cross(right);
  const step = [WIDE / ACROSS, HIGH / SIZE] as const, middle = new Vector3();
  const blank = new DepthTexture(1, 1), map = texture(blank) as unknown as TextureNode, matrix = uniform(new Matrix4());

  return {
    node,
    /** `focus`: Mitte des Gefährts */
    follow(focus: Vector3) {
      const u = Math.round((focus.dot(right) - AHEAD) / step[0]) * step[0], v = Math.round(focus.dot(up) / step[1]) * step[1], w = Math.round(focus.dot(light));
      middle.set(0, 0, 0).addScaledVector(right, u).addScaledVector(up, v).addScaledVector(light, w);
      target.position.copy(middle);
      lamp.position.copy(middle).addScaledVector(light, BACK);
      target.updateMatrixWorld(); lamp.updateMatrixWorld();
      if (node.shadowMap) map.value = node.shadowMap.depthTexture;
      // Rechnet Lage und Matrix schon jetzt, damit Halme und Boden im selben Bild dieselbe Karte lesen.
      lamp.shadow.updateMatrices(lamp);
      (matrix.value as Matrix4).copy(lamp.shadow.matrix);
    },
    /** Licht an einem Ort, vier Griffe, auch im Eckenprogramm: so liegt der Schatten auf den Halmen, ohne je Bildpunkt zu rechnen. */
    soft(place: V3): F {
      const at = as<V3>(matrix.mul(vec4(place, 1)).xyz).toVar(), cell = as<Node<"vec2">>(at.xy).toVar(), inside = cell.x.greaterThan(0.01).and(cell.x.lessThan(0.99)).and(cell.y.greaterThan(0.01)).and(cell.y.lessThan(0.99)).and(at.z.lessThan(1));
      const tap = (x: number, y: number) => {
        const p = ivec2(cell.x.mul(ACROSS).add(x).clamp(0, ACROSS - 1).toInt(), cell.y.oneMinus().mul(SIZE).add(y).clamp(0, SIZE - 1).toInt());
        return as<F>(map.load(p).r.lessThan(at.z.sub(0.0004)).select(0, 1));
      };
      const sum = tap(-6, -4).add(tap(5, -7)).add(tap(7, 5)).add(tap(-4, 7)).mul(0.25);
      return as<F>(inside.select(saturate(sum), float(1)));
    },
    dispose() { node.dispose(); lamp.shadow.dispose(); blank.dispose(); }, // der Knoten gibt auch das Schattenmaterial her, an dem sonst Vitas Netze hängen blieben
  };
}
export type Shade = ReturnType<typeof createShade>;
