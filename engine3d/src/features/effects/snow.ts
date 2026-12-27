// Schneefall: Flocken fallen langsam durch einen Kasten und nehmen jedes Licht mit seinem Schatten an. Wie der Staub (dust.ts) liegen sie
// im Hauptpass, ihre Lage folgt allein aus der Zeit (snowField.ts). Anders als er decken sie: Reines Licht überstrahlte vor hellem Grund.
import { AddEquation, Color, CustomBlending, InstancedBufferAttribute, InstancedBufferGeometry, LightingModel, Mesh, NodeMaterial, OneFactor, OneMinusSrcAlphaFactor, Vector2, Vector3, type Light, type Node, type NodeBuilder } from "three/webgpu";
import { attribute, cameraProjectionMatrix, cos, float, luminance, mix, modelViewMatrix, mrt, positionGeometry, positionViewDirection, property, select, sin, smoothstep, uniform, vec2, vec3, vec4 } from "three/tsl";
import { fleeting } from "./dust.ts";
import { createRandom } from "./emission.ts";
import { quad } from "./pool.ts";
import { CLASSES, EDGE, fieldOf, flakeCount, GUST, LOOK, MIX, SPREAD, SWAY } from "./snowField.ts";
import type { EffectFactory } from "./types.ts";

type F = Node<"float">;
type V3 = Node<"vec3">;

/** So stark verdrängt eine Flocke den Verlauf der Kantenglättung, `LEFT` an der Stelle, die sie gerade verlassen hat */
const FLEETING = 0.55, LEFT = 1;
/** Lampen ohne Schatten zählen nur so viel. Heller als `MOST` wird keine Flocke, sonst flackerte das Leuchten. */
const DIFFUSE = 0.2, MOST = 2, GAIN = 3.5;

/** Raumlicht im Schatten: Nachts so viel stärker, dass man die Flocken ahnt. Je heller der Raum, desto weniger, sonst leuchteten sie bei offenem Tor überall gleich. */
const LIFT = { most: 3.5, soft: 12 }, luma = ({ r, g, b }: Color) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

/** Maske für die Kantenglättung. `seen`: Licht, das die Flocke dem Bild gibt, `behind`: Abstand hinter ihr auf der Spur, in halben Breiten. Ab 1 ist die Stelle frei. */
export const snowMask = (seen: F, behind: F): F => fleeting(seen, mix(float(FLEETING), float(LEFT), smoothstep(0.4, 1, behind)) as F);

/** Licht einer Flocke ohne ihre Deckung */
const lit = property("vec3", "schneelicht") as unknown as V3 & { assign(v: unknown): void };

/** Eine Flocke streut halb rundum, halb nach vorn: Gegen das Licht leuchtet sie, mit ihm im Rücken bleibt sie matt sichtbar. */
class SnowLighting extends LightingModel {
  override direct(data: Parameters<LightingModel["direct"]>[0]) {
    const { lightNode, lightDirection, lightColor, reflectedLight } = data as unknown as { lightNode?: { light?: Light }; lightDirection: V3; lightColor: V3; reflectedLight: { directDiffuse: { addAssign(n: unknown): void } } };
    const g = 0.5, along = lightDirection.dot(positionViewDirection).negate(), ahead = float(1 - g * g).div(float(1 + g * g).sub(along.mul(2 * g)).pow(1.5));
    reflectedLight.directDiffuse.addAssign(lightColor.mul(ahead.mul(0.5).add(0.5)).mul((lightNode?.light?.castShadow ? 1 : DIFFUSE) * GAIN / Math.PI));
  }
}
class SnowMaterial extends NodeMaterial {
  override setupLightingModel() { return new SnowLighting(); }
  override setupOutput(builder: NodeBuilder, out: Node<"vec4">) {
    lit.assign(out.rgb.mul(float(MOST).div(luminance(out.rgb).max(MOST))));
    return super.setupOutput(builder, vec4(lit.mul(out.a), out.a) as never);
  }
}

const TURN = 2 * Math.PI;
type Box = { extent: V3; wind: Node<"vec2"> };
/** `flakeAt` (snowField.ts) als Programm: Ort im Kasten ab dessen unterer Ecke, Weg seit `before`, Größe, Deckung hier und am Ort davor */
export function flakeNode(seed: Node<"vec4">, { extent, wind }: Box, time: F, before: F): { at: V3; moved: V3; size: F; cover: F; covered: F } {
  const own = seed.w, by = (m: number) => own.mul(m).fract(), pick = (of: (c: (typeof CLASSES)[number]) => F) => select(own.lessThan(CLASSES[0].to), of(CLASSES[0]), select(own.lessThan(CLASSES[1].to), of(CLASSES[1]), of(CLASSES[2]))) as F;
  const size = pick((c) => mix(float(c.size[0]), float(c.size[1]), by(MIX.size)) as F), fall = pick((c) => float(c.fall) as F).mul(by(MIX.fall).mul(2 * SPREAD).add(1 - SPREAD));
  const period = by(MIX.period).mul(SWAY.to - SWAY.from).add(SWAY.from), reach = period.mul(SWAY.reach);
  const way = (t: F): V3 => {
    const blown = wind.mul(t.add(cos(t.mul(TURN / GUST.sec)).oneMinus().mul(GUST.share * GUST.sec / TURN))), turn = t.mul(TURN).div(period), swing = (pace: number, m: number) => reach.mul(sin(turn.mul(pace).add(by(m).mul(TURN))));
    return vec3(blown.x.add(swing(1, MIX.x)), fall.mul(t).negate(), blown.y.add(swing(0.8, MIX.z))) as V3;
  };
  const cover = (p: V3): F => {
    const near = (v: F, long: F, over: number) => v.min(long.sub(v)).div(over).clamp(0, 1);
    return near(p.x, extent.x, EDGE.side).mul(near(p.z, extent.z, EDGE.side)).mul(extent.y.sub(p.y).div(EDGE.top).clamp(0, 1)).mul(p.y.div(EDGE.bottom).clamp(0, 1)) as F;
  };
  const now = way(time).toVar(), moved = now.sub(way(before)).toVar(), at = seed.xyz.add(now.div(extent)).fract().mul(extent).toVar();
  return { at, moved, size, cover: cover(at), covered: cover(at.sub(moved) as V3) };
}

export const snow: EffectFactory = ({ emitter, shading, amount, seed }) => {
  const field = fieldOf(emitter), { min, max, wind } = field, count = flakeCount(field, emitter.rate, amount), random = createRandom(seed * 1e6), geometry = new InstancedBufferGeometry(), shape = quad();
  geometry.setIndex(shape.getIndex());
  geometry.setAttribute("position", shape.getAttribute("position"));
  geometry.setAttribute("aFlake", new InstancedBufferAttribute(Float32Array.from({ length: count * 4 }, random), 4));
  geometry.instanceCount = count;
  const flake = attribute<"vec4">("aFlake", "vec4"), corner = uniform(new Vector3(...min)), extent = uniform(new Vector3(...max).sub(new Vector3(...min))), blow = uniform(new Vector2(...wind)), level = uniform(1), air = uniform(new Color(0));
  const { at, moved, cover, covered, size: real } = flakeNode(flake, { extent, wind: blow }, shading.time, shading.before), size = real.toVar();

  // Das Viereck reicht vom Ort im vorigen Bild bis hierher. Zu sehen ist die Flocke nur vorn, der Rest meldet der Kantenglättung, was sie gerade verlassen hat.
  const head = modelViewMatrix.mul(vec4(corner.add(at), 1)).xyz.toVar(), tail = modelViewMatrix.mul(vec4(corner.add(at).sub(moved), 1)).xyz.toVar();
  const flat = head.xy.sub(tail.xy).toVar(), long = flat.length().toVar(), along = select(long.greaterThan(1e-5), flat.div(long.max(1e-5)), vec2(0, -1)).toVar();
  const far = head.z.negate(), wide = size.max(far.mul(shading.pixel).mul(LOOK.least)).mul(0.5).toVar();
  const s = mix(wide.negate(), long.add(wide), positionGeometry.x.mul(0.5).add(0.5)).toVar(), d = positionGeometry.y.mul(wide).toVar();
  const spot = vec4(tail.xy.add(along.mul(s)).add(vec2(along.y.negate(), along.x).mul(d)), head.z, 1).toVar();

  const material = new SnowMaterial();
  Object.assign(material, { name: "schnee", transparent: true, depthWrite: false, lights: true, fog: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor });
  material.positionNode = corner.add(at);
  material.vertexNode = cameraProjectionMatrix.mul(spot);
  const shown = size.mul(0.5).div(wide).pow(1.2).mul(smoothstep(1.2, 2.5, far)).mul(level.mul(1.05).sub(flake.w.mul(23.1).fract()).mul(20).clamp(0, 1));
  const strength = shown.mul(cover).toVarying(), felt = shown.mul(cover.max(covered)).toVarying();
  // In halben Breiten: x quer, y längs ab der Flocke, z Länge der Spur
  const place = vec3(d, long.sub(s), long).div(wide).toVarying(), r = place.xy.length(), left = place.y.sub(place.y.clamp(0, place.z));
  material.maskNode = vec2(place.x, left).length().lessThan(1);
  material.colorNode = vec3(1);
  (material as unknown as { emissiveNode: Node }).emissiveNode = air;
  material.opacityNode = r.oneMinus().clamp(0, 1).pow(0.8).mul(strength).mul(LOOK.cover);
  const seen = luminance(lit).mul(felt).mul(LOOK.cover);
  // Deckkraft 0: Normale und Bewegung der Fläche dahinter bleiben stehen (Mischung in pipeline.ts). In z steht die Maske für uncovered.ts.
  material.mrtNode = mrt({ normal: vec4(0), velocity: vec4(0, 0, snowMask(seen as F, place.y as F), 0) });
  const object = new Mesh(geometry, material);
  object.frustumCulled = false;
  object.receiveShadow = true;
  object.renderOrder = 10;
  object.raycast = () => {};
  return {
    object, layer: "scene", memory: 0, ramp: { up: 8, down: 8 }, air: new Vector3((min[0] + max[0]) / 2, 1.7, (min[2] + max[2]) / 2),
    update(f) { object.visible = f.level > 0; level.value = f.level; air.value.copy(f.light.ambient).multiplyScalar(LIFT.most / (1 + LIFT.soft * luma(f.light.ambient))); },
    dispose() { geometry.dispose(); material.dispose(); },
  };
};
