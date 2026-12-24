// Kerzenflamme: ein Tropfen aus Licht auf einem Viereck, das aufrecht steht und sich zur Kamera dreht. Für die kleine Flamme
// ist der Raumkörper aus flame.ts zu teuer und zu zerfranst. Der Knoten liegt auf der Dochtspitze. `rate` ist die Breite des
// Vierecks samt Lichthof in Metern, die Flamme selbst ist gut ein Drittel so breit.
import { Mesh, PlaneGeometry } from "three/webgpu";
import { cameraProjectionMatrix, cameraViewMatrix, exp, float, Fn, mix, modelViewMatrix, positionGeometry, sin, smoothstep, uniform, vec2, vec3, vec4 } from "three/tsl";
import { glowMaterial } from "./shading.ts";
import type { EffectFactory } from "./types.ts";

export const candle: EffectFactory = ({ emitter, shading, seed }) => {
  const width = emitter.rate, height = width * 1.7, strength = uniform(0), phase = seed * 40;
  // Ein Viertel liegt unter dem Docht, dort hat der Lichthof Platz.
  const plane = new PlaneGeometry(1, 1).translate(0, 0.25, 0);
  const spot = modelViewMatrix.mul(vec4(0, 0, 0, 1)).xyz, up = cameraViewMatrix.mul(vec4(0, 1, 0, 0)).xyz;
  const place = spot.add(vec3(positionGeometry.x.mul(width), 0, 0)).add(up.mul(positionGeometry.y.mul(height)));
  const color = Fn(() => {
    const p = positionGeometry.toVarying(), time = shading.time.add(phase);
    // y von 0 am Docht bis 1 an der Spitze. Die Flamme atmet und neigt sich, die Spitze am meisten.
    const tall = sin(time.mul(2.3)).mul(0.05).add(sin(time.mul(7.9)).mul(0.03)).add(0.6), y = p.y.div(tall).toVar();
    const lean = sin(time.mul(1.7)).mul(0.07).add(sin(time.mul(5.3)).mul(0.03)).mul(y.clamp(0, 1).pow2()), x = p.x.sub(lean).toVar();
    const inside = smoothstep(0, 0.04, y).mul(smoothstep(1, 0.96, y)), wide = y.clamp(0, 1).pow(0.55).mul(y.clamp(0, 1).oneMinus().pow(0.85)).mul(0.36).max(0.002);
    const across = x.abs().div(wide), body = smoothstep(1, 0.35, across).mul(inside).toVar(), core = smoothstep(0.75, 0, across).mul(inside);
    // Am Docht bläulich, darüber fast weiß, Rand und Spitze orange
    const tint = mix(vec3(0.12, 0.2, 0.9), mix(vec3(1, 0.3, 0.03), vec3(1, 0.72, 0.32), core), smoothstep(0.02, 0.26, y));
    const halo = exp(vec2(x.mul(5.2), y.sub(0.42).mul(1.9)).length().pow2().mul(-1)).mul(p.x.abs().mul(2).oneMinus().clamp(0, 1)).mul(smoothstep(0.75, 0.45, p.y)).mul(smoothstep(-0.25, 0, p.y));
    const light = tint.mul(body).mul(core.mul(4.2).add(1.4)).add(vec3(1, 0.36, 0.07).mul(halo).mul(0.16)), soft = shading.soft(spot.z.add(0.02), 0.02);
    return vec4(light, body.mul(0.9)).mul(strength).mul(soft).mul(sin(time.mul(11)).mul(0.05).add(float(0.95)));
  })();
  const material = glowMaterial("kerze", cameraProjectionMatrix.mul(vec4(place, 1)), color), object = new Mesh(plane, material);
  object.frustumCulled = false;
  return {
    object, layer: "glow", memory: 0, ramp: { up: 0.6, down: 0.4 },
    update({ level, origin }) {
      object.position.copy(origin);
      strength.value = level;
      object.visible = level > 0.01;
    },
    dispose() { plane.dispose(); material.dispose(); },
  };
};
