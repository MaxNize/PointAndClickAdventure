// Heiße Luft: Eine aufrechte, zur Kamera gedrehte Fläche verschiebt, was hinter ihr liegt, mit aufsteigendem Rauschen. `rate` ist die
// Stärke, 1 verschiebt um bis zu gut einen Zentimeter. Sie liegt im Hauptpass, vor allem anderen Durchsichtigen, und liest dieselbe Kopie wie Glas
// (src/materials/behind.ts): Glas und Staub liegen unverzerrt darüber, Dampf und Funken ohnehin (overlay.ts).
import { AddEquation, CustomBlending, Mesh, NodeMaterial, OneFactor, PlaneGeometry, Vector2 } from "three/webgpu";
import { cameraFar, cameraNear, cameraProjectionMatrix, float, Fn, If, modelViewMatrix, mrt, perspectiveDepthToViewZ, positionGeometry, property, screenSize, screenUV, step, texture3D, uniform, vec2, vec3, vec4 } from "three/tsl";
import type { Node } from "three/webgpu";
import { behind, depthBehind, read } from "../../materials/behind.ts";
import { share, volume } from "./noise.ts";
import type { EffectFactory } from "./types.ts";

/** Größte Verschiebung in m bei Stärke 1, das Rauschen erreicht davon meist die Hälfte. */
const REACH = 0.036;
/** Erst was so weit (m) hinter der Luft liegt, verschiebt sich ganz. Näheres steht fast still, es sitzt ja in ihr. */
const DEPTH = 0.3;

export const heat: EffectFactory = ({ emitter, shading, seed }) => {
  const [width, height] = emitter.size!, [dx, dy, dz] = emitter.offset ?? [0, 0, 0], rest = emitter.rest ?? 0, top = float(0);
  const noise = share(volume), strength = uniform(0), size = uniform(new Vector2(width, height)), start = uniform(seed * 7), drift = property("vec2", "heatDrift") as unknown as Node<"vec2">;
  const geometry = new PlaneGeometry(1, 1).translate(0, 0.5, 0), corner = positionGeometry.xy;
  // Aufrecht im Raum, quer zur Kamera
  const up = modelViewMatrix.mul(vec4(0, 1, 0, 0)).xyz, view = modelViewMatrix.mul(vec4(0, 0, 0, 1)).xyz.add(vec3(corner.x.mul(size.x), 0, 0)).add(up.mul(corner.y.mul(size.y)));
  const place = corner.toVarying(), viewZ = view.z.toVarying();

  /** Verschiebung in m, quer und hoch: träge Schwaden, rund 25 cm groß, darin wenig feines Zittern. Allein sähe das Zittern an geraden Kanten wie eine Säge aus. */
  const sway = (t: Node<"float">) => {
    const x = place.x.mul(size.x), y = place.y.mul(size.y);
    const slow = texture3D(noise.value, vec3(x.mul(0.8).add(start), y.mul(1.15).sub(t.mul(0.5)), t.mul(0.09))).level(top).ba.sub(0.5);
    const fast = texture3D(noise.value, vec3(x.mul(2.3), y.mul(3.1).sub(t.mul(2.1)), t.mul(0.17).add(start))).level(top).ba.sub(0.5);
    return slow.add(fast.mul(0.4)).mul(vec2(1, 0.7));
  };
  const zAt = (at: Node<"vec2">) => perspectiveDepthToViewZ(read(depthBehind, at as never).r, cameraNear, cameraFar);

  const material = new NodeMaterial();
  // Addiert wird nur der Unterschied zum Bild dahinter: Wo sich nichts verschiebt, bleibt es genau stehen, und überlappende Luft stört sich nicht.
  Object.assign(material, { name: "hitze", transparent: true, depthWrite: false, lights: false, fog: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneFactor });
  material.vertexNode = cameraProjectionMatrix.mul(vec4(view, 1));
  material.outputNode = Fn(() => {
    const out = vec3(0).toVar();
    drift.assign(vec2(0));
    const side = place.x.mul(2).pow2().oneMinus().clamp(0, 1).pow(1.5), mask = side.mul(place.y.smoothstep(0, 0.08)).mul(place.y.oneMinus().clamp(0, 1).pow(1.6)).mul(strength).toVar();
    If(mask.greaterThan(0.004), () => {
      const apart = viewZ.sub(zAt(screenUV as never)).div(DEPTH).clamp(0, 1);
      // Größe eines Meters auf dem Schirm, dort zeigt y nach unten
      const metre = cameraProjectionMatrix.mul(vec4(0.5, -0.5, 0, 0)).xy.div(viewZ.negate().max(0.05)).mul(mask).mul(apart).mul(REACH).toVar();
      const by = sway(shading.time).mul(metre).toVar(), at = screenUV.add(by).clamp(0.001, 0.999).toVar(), half = vec2(0.5).div(screenSize).toVar();
      // Steht dort etwas vor der Luft (Figur, Geländer), bleibt der Bildpunkt, wo er ist. Gelesen wird zwischen vier Punkten gemittelt, also zählen alle vier.
      const nearest = (sx: number, sy: number) => read(depthBehind, at.add(half.mul(vec2(sx, sy))) as never).r;
      const first = nearest(-1, -1).min(nearest(1, -1)).min(nearest(-1, 1)).min(nearest(1, 1));
      const free = step(perspectiveDepthToViewZ(first, cameraNear, cameraFar), viewZ).toVar();
      out.assign(read(behind, at as never).rgb.sub(read(behind, screenUV as never).rgb).mul(free));
      // So weit wandert das Bild seit dem vorigen. Damit findet die Kantenglättung den Verlauf, statt ihn zu verwischen.
      drift.assign(sway(shading.before).mul(metre).sub(by).mul(free).mul(vec2(2, -2)));
    });
    return vec4(out, 0);
  })();
  material.mrtNode = mrt({ normal: vec4(0), velocity: vec4(drift, 0, 0) });

  const object = new Mesh(geometry, material);
  object.renderOrder = -1;
  // Die Fläche dreht sich erst im Programm, zum Weglassen zählt deshalb eine Kugel um sie.
  geometry.computeBoundingSphere();
  geometry.boundingSphere!.center.set(0, height / 2, 0);
  geometry.boundingSphere!.radius = Math.hypot(width, height) / 2;
  return {
    object, layer: "scene", memory: 0, ramp: { up: 3, down: 5 },
    update({ level, origin }) {
      object.position.set(origin.x + dx, origin.y + dy, origin.z + dz);
      strength.value = emitter.rate * (rest + (1 - rest) * level);
      object.visible = strength.value > 0.004;
    },
    dispose() { geometry.dispose(); material.dispose(); noise.release(); },
  };
};
