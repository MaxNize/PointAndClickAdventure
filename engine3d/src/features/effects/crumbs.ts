// Flocken beim Auflösen: Was die Front gelöst hat, fällt, streut und bleibt kurz liegen. Der Hauptprozessor schreibt je Flocke nur Ort und Zeit
// der Geburt, alles Weitere rechnet das Programm aus der Zeit (crumbField.ts). Gezeichnet wird wie Schnee (snow.ts): ein weiches Viereck im Hauptpass mit
// echten Lichtern und Schatten, nie schmaler als zwei Bildpunkte, dazu die Maske für die Kantenglättung. So flimmert auch in der Ferne nichts.
import { AddEquation, Color, CustomBlending, InstancedBufferAttribute, InstancedBufferGeometry, LightingModel, Mesh, NodeMaterial, OneFactor, OneMinusSrcAlphaFactor, type Node, type NodeBuilder } from "three/webgpu";
import { attribute, bool, cameraProjectionMatrix, cos, exp, float, luminance, mix, modelViewMatrix, mrt, positionGeometry, property, select, sin, smoothstep, uniform, vec2, vec3, vec4 } from "three/tsl";
import { skipLamps } from "../../materials/skipLamps.ts";
import type { DissolveStuff } from "../../world/dissolveSchema.ts";
import { FALL, FLAT, LIFE, type Fall } from "./crumbField.ts";
import { quad } from "./pool.ts";
import type { Shading } from "./shading.ts";
import { snowMask, trailNode } from "./snow.ts";

type F = Node<"float">;
type V3 = Node<"vec3">;
type V4 = Node<"vec4">;
/** Schmaler als so viele Bildpunkte wird keine Flocke, dafür blasser. */
const LEAST = 2;
/** Eine raue Flocke gibt weniger Licht zurück als eine glatte Fläche und nimmt ihm einen Teil der Farbe. Heller und bunter sähen sie aus wie Funken. */
const GAIN = 0.8, FADED = 0.4, COVER = 0.85;

const lit = property("vec3", "staublicht") as unknown as V3 & { assign(v: unknown): void };
/** Eine Flocke taumelt: Sie nimmt jedes Licht nach ihrer eigenen Neigung an, auch das von hinten. */
class CrumbLighting extends LightingModel {
  litFromBehind = bool(true);
  readonly tilt: V3;
  constructor(tilt: V3) { super(); this.tilt = tilt; }
  override direct(data: Parameters<LightingModel["direct"]>[0]) {
    const { lightDirection, lightColor, reflectedLight } = data as unknown as { lightDirection: V3; lightColor: V3; reflectedLight: { directDiffuse: { addAssign(n: unknown): void } } };
    reflectedLight.directDiffuse.addAssign(lightColor.mul(this.tilt.dot(lightDirection).mul(0.5).add(0.5)).mul(GAIN / Math.PI));
  }
}
class CrumbMaterial extends NodeMaterial {
  readonly tint: V3; readonly tilt: V3;
  constructor(tint: V3, tilt: V3) { super(); this.tint = tint; this.tilt = tilt; }
  override setupLightingModel() { const model = new CrumbLighting(this.tilt); skipLamps(model); return model; }
  override setupOutput(builder: NodeBuilder, out: V4) { lit.assign(mix(out.rgb, vec3(luminance(out.rgb)), FADED).mul(this.tint)); return super.setupOutput(builder, vec4(lit.mul(out.a), out.a) as never); }
}

const within = ([from, to]: readonly [number, number], x: F): F => x.mul(to - from).add(from) as F;
/** `crumbAt` und `coverAt` (crumbField.ts) als Programm. `from`: Ort und in w die Zeit der Geburt */
export function crumbNode(from: V4, seed: V4, { dust, floor, spread }: Fall<F>, time: F, before: F): { at: V3; moved: V3; cover: F; covered: F; turn: F } {
  const slow = within(FALL.slow, seed.x).toVar(), pace = within(FALL.pace, seed.y).mul(dust.fall).toVar(), high = from.y.sub(floor).max(0).toVar(), land = high.div(pace).add(slow).toVar();
  const around = seed.z.mul(2 * Math.PI), out = within([0.1, 1], seed.w).mul(spread), gone = land.add(within(LIFE.lie, seed.w.mul(13).fract() as F));
  const way = (t: F): V3 => {
    const flown = t.min(land), wide = out.mul(flown.div(flown.add(FALL.half))), dropped = pace.mul(t.sub(slow.mul(exp(t.div(slow).negate()).oneMinus())));
    return vec3(cos(around).mul(wide).add(flown.mul(dust.wind[0])), dropped.min(high).negate(), sin(around).mul(wide).add(flown.mul(dust.wind[1]))) as V3;
  };
  const cover = (t: F): F => t.div(LIFE.rise).clamp(0, 1).mul(t.sub(gone).div(LIFE.fade).oneMinus().clamp(0, 1)) as F;
  const age = time.sub(from.w).max(0).toVar(), last = before.sub(from.w).max(0).toVar(), now = way(age as F).toVar();
  return { at: from.xyz.add(now) as V3, moved: now.sub(way(last as F)) as V3, cover: cover(age as F), covered: cover(last as F), turn: age.min(land).mul(seed.w.mul(5).add(1.5)).add(seed.x.mul(40)) as F };
}

export type Crumbs = { readonly mesh: Mesh; /** Licht ohne Richtung am Ort des Staubs */ readonly air: Color; /** Schreibt die Geburt der Flocke `i` (raumlokal). Sie kommen der Reihe nach. */ birth(i: number, x: number, y: number, z: number, time: number): void; /** Ab hier gibt es keine mehr */ clear(): void; floor: number; dispose(): void };

export function createCrumbs({ look, count, spread, shading, random }: { look: DissolveStuff; count: number; /** m */ spread: number; shading: Shading; random: () => number }): Crumbs {
  const { dust } = look, geometry = new InstancedBufferGeometry(), shape = quad();
  geometry.setIndex(shape.getIndex());
  geometry.setAttribute("position", shape.getAttribute("position"));
  const born = new InstancedBufferAttribute(new Float32Array(count * 4).fill(1e9), 4), range = { start: 0, count: 0 };
  geometry.setAttribute("aFrom", born);
  geometry.setAttribute("aSeed", new InstancedBufferAttribute(Float32Array.from({ length: count * 4 }, random), 4));
  geometry.instanceCount = 1;
  const seed = attribute<"vec4">("aSeed", "vec4"), floor = uniform(0), air = uniform(new Color(0));
  const flying = crumbNode(attribute<"vec4">("aFrom", "vec4"), seed, { dust, floor: floor as unknown as F, spread }, shading.time, shading.before), dice = seed.w.mul(17).fract();
  const size = mix(float(dust.size[0]), float(dust.size[1]), dice.mul(dice)).toVar(), at = flying.at.add(vec3(0, size.mul(0.5), 0)).toVar(), turn = flying.turn.toVar();
  const widen = (far: F) => size.max(far.mul(shading.pixel).mul(shading.blur.add(1)).mul(LEAST)).mul(0.5) as F;
  const trail = trailNode({ ...flying, at: at as V3, size } as never, (p) => modelViewMatrix.mul(vec4(p, 1)).xyz as V3, widen, positionGeometry);
  const thin = size.mul(0.5).div(trail.wide).pow(1.2).mul(smoothstep(0.1, 0.4, trail.far)), strength = thin.mul(flying.cover).toVarying(), felt = thin.mul(trail.least).toVarying(), place = trail.place.toVarying();
  // Zeigt sie die Kante, ist sie schmal. Ist sie kaum breiter als ein Bildpunkt, bleibt sie rund, sonst verschwände sie dabei.
  const edgeOn = mix(float(1), cos(turn).abs().mul(1 - FLAT).add(FLAT), smoothstep(0.4, 0.9, size.mul(0.5).div(trail.wide))), spin = vec3(cos(turn.mul(0.7)), sin(turn.mul(0.7)), edgeOn).toVarying();
  const shaped = vec2(place.x.mul(spin.x).add(place.y.mul(spin.y)), place.y.mul(spin.x).sub(place.x.mul(spin.y)).div(spin.z)), left = place.y.sub(place.y.clamp(0, place.z));
  const tint = mix(uniform(new Color(look.dark)), uniform(new Color(look.color)), seed.z.mul(0.6).add(0.4)).toVarying() as unknown as V3;
  const tilt = vec3(sin(turn).mul(cos(seed.y.mul(31))), sin(turn).mul(sin(seed.y.mul(31))), cos(turn)).toVarying() as unknown as V3;
  const material = new CrumbMaterial(tint, tilt);
  Object.assign(material, { name: "flocken", transparent: true, depthWrite: false, lights: true, fog: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor });
  material.positionNode = at;
  // Wer noch nicht oder nicht mehr da ist, fällt auf einen Punkt zusammen und kostet keinen Bildpunkt.
  material.vertexNode = select(trail.least.mul(thin).greaterThan(0), cameraProjectionMatrix.mul(vec4(trail.spot, 1)), vec4(0, 0, 0, 1));
  material.maskNode = vec2(place.x, left).length().lessThan(1);
  material.colorNode = vec3(1);
  (material as unknown as { emissiveNode: Node }).emissiveNode = air;
  material.opacityNode = smoothstep(1, 0.45, shaped.length()).mul(strength).mul(COVER);
  // Deckkraft 0 und Maske in z wie beim Schnee. Hier zählt die Deckung, nicht das Licht: Auch eine dunkle Flocke verdeckt die Wand, und ohne Maske mittelte sie der Ersatzfilter weg. Wer liegt, gehört zur ruhenden Fläche: keine Maske, sonst wäre der Boden dort unruhig.
  const moving = place.z.mul(4).clamp(0, 1);
  material.mrtNode = mrt({ normal: vec4(0), velocity: vec4(0, 0, snowMask(felt as F, place.y as F).mul(moving), 0) });
  const mesh = new Mesh(geometry, material);
  Object.assign(mesh, { name: "flocken", frustumCulled: false, receiveShadow: true, renderOrder: 10, visible: false, raycast() {} });
  return {
    mesh, air: air.value,
    birth(i, x, y, z, time) {
      born.setXYZW(i, x, y, z, time);
      // Nur was neu ist, geht an die Grafikkarte. Hat sie das Letzte noch nicht geholt, wächst der Bereich.
      if (!born.updateRanges.length) { range.start = i * 4; range.count = 0; born.updateRanges.push(range); }
      range.count = (i + 1) * 4 - range.start;
      born.needsUpdate = true;
      geometry.instanceCount = i + 1;
    },
    clear() { geometry.instanceCount = 1; born.setW(0, 1e9); born.clearUpdateRanges(); born.needsUpdate = true; mesh.visible = false; },
    set floor(y: number) { floor.value = y; }, get floor() { return floor.value; },
    dispose() { geometry.dispose(); material.dispose(); },
  };
}
