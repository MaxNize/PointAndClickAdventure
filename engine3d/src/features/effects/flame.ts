// Feuer als Raumkörper: Ein Strahl je Bildpunkt läuft durch einen Kasten über dem Knoten und sammelt Glut aus steigendem
// Rauschen. So hat die Flamme Tiefe und wiederholt sich nie. `rate` ist die Breite des Feuers in Metern, die Höhe folgt
// daraus. Der Knoten liegt mitten auf dem Glutbett.
import { BackSide, BoxGeometry, MathUtils, Mesh, Vector3 } from "three/webgpu";
import { abs, cameraPosition, cameraProjectionMatrix, float, Fn, If, interleavedGradientNoise, Loop, max, min, mix, modelViewMatrix, modelWorldMatrixInverse, positionGeometry, screenCoordinate, smoothstep, texture3D, uniform, vec3, vec4 } from "three/tsl";
import { share, volume } from "./noise.ts";
import { glowMaterial } from "./shading.ts";
import type { EffectFactory } from "./types.ts";

const STEPS = 18;
/** Beim Anfachen schlägt das Feuer hoch: `SURGE` mal so stark, ab `HOLD_SEC` fällt es bis `CALM_SEC` auf seine Ruhe zurück. */
const SURGE = 1.55, HOLD_SEC = 4.2, CALM_SEC = 7.5;
export const surge = (age: number) => 1 + (SURGE - 1) * (1 - MathUtils.smoothstep(age, HOLD_SEC, CALM_SEC));

export const flame: EffectFactory = ({ emitter, shading, seed }) => {
  const width = emitter.rate, size = new Vector3(width * 1.15, width * 1.25, width * 0.62), noise = share(volume), strength = uniform(0);
  const box = new BoxGeometry(1, 1, 1).translate(0, 0.5, 0), scale = vec3(size.x, size.y, size.z);
  const shift = seed * 7;
  const color = Fn(() => {
    // Koordinaten im Kasten: x und z von −0,5 bis 0,5, y von 0 bis 1
    const eye = modelWorldMatrixInverse.mul(vec4(cameraPosition, 1)).xyz.div(scale).toVar(), exit = positionGeometry.toVarying(), ray = exit.sub(eye).toVar();
    const inv = vec3(1).div(ray), a = vec3(-0.5, 0, -0.5).sub(eye).mul(inv), b = vec3(0.5, 1, 0.5).sub(eye).mul(inv), near = min(a, b);
    const from = max(max(near.x, near.y), max(near.z, 0)).toVar(), step = float(1).sub(from).div(STEPS).toVar();
    const thick = ray.mul(scale).length().mul(step).div(width).toVar();
    const t = from.add(step.mul(interleavedGradientNoise(screenCoordinate.xy))).toVar(), light = vec3(0).toVar(), clear = float(1).toVar();
    const time = shading.time, soft = float(1).toVar();
    // Die Tiefe einmal für die Mitte des Wegs: Das Feuer steht frei, nur Rost und Kohlen verdecken seinen Fuß.
    const middle = eye.add(ray.mul(from.add(1).mul(0.5))), viewZ = modelViewMatrix.mul(vec4(middle.mul(scale), 1)).z;
    soft.assign(shading.soft(viewZ, width * 0.12));
    If(soft.greaterThan(0.004), () => {
      Loop(STEPS, () => {
        const p = eye.add(ray.mul(t)).toVar(), y = p.y;
        const lift = vec3(p.x.mul(0.9).add(shift), y.mul(0.62).sub(time.mul(0.95)), p.z.mul(0.7).add(time.mul(0.07)));
        const big = texture3D(noise.value, lift.mul(0.8)).rgba.sub(0.5).toVar(), fine = texture3D(noise.value, lift.mul(vec3(1.9, 1.5, 1.9)).sub(vec3(0, time.mul(0.5), 0))).g.sub(0.5);
        // Oben wedelt die Flamme weit aus, unten hält das Glutbett sie fest.
        const x = p.x.add(big.b.mul(y).mul(0.62)).toVar(), z = p.z.add(big.a.mul(y).mul(0.5));
        const tongue = texture3D(noise.value, vec3(x.mul(1.15).add(shift), time.mul(0.23), z.mul(0.7).add(0.3))).r;
        const top = mix(float(0.3), float(1.05), smoothstep(0.32, 0.72, tongue)).mul(strength).mul(abs(x).mul(y.mul(-3).exp().mul(0.45).add(1.85)).pow(2.2).oneMinus().clamp(0, 1));
        const shell = float(1).sub(abs(z).mul(2.1).pow(2)).clamp(0, 1), rise = top.sub(y).div(top.max(0.05)).toVar();
        const body = rise.add(fine.mul(0.85).mul(y.mul(1.6).add(0.25))).add(big.r.mul(0.5)).mul(shell).toVar();
        const fire = smoothstep(0.08, 0.62, body).mul(smoothstep(0.06, 0.3, top)).mul(y.oneMinus().mul(6).clamp(0, 1)).mul(smoothstep(0, 0.16, y)).toVar();
        // Am Fuß und im Kern gelb bis fast weiß, die Spitzen orange, dünne Fetzen rot.
        const hot = fire.mul(rise.clamp(0, 1).mul(0.6).add(fine.mul(1.1)).add(0.32)).clamp(0, 1);
        const tint = mix(mix(vec3(0.7, 0.05, 0.004), vec3(1, 0.17, 0.008), smoothstep(0.05, 0.4, hot)), vec3(1, 0.4, 0.045), smoothstep(0.4, 0.95, hot));
        light.addAssign(tint.mul(fire).mul(hot.pow2().mul(4.6).add(0.55)).mul(thick).mul(clear));
        clear.mulAssign(fire.mul(thick).mul(-2.2).exp());
        t.addAssign(step);
      });
    });
    return vec4(light.mul(soft), clear.oneMinus().mul(soft).mul(0.85));
  })();
  const material = glowMaterial("flammen", cameraProjectionMatrix.mul(modelViewMatrix).mul(vec4(positionGeometry.mul(scale), 1)), color);
  material.side = BackSide; // so bleibt das Feuer sichtbar, wenn die Kamera hineinfährt
  const object = new Mesh(box, material);
  object.frustumCulled = false;
  let last: number | undefined, lit = -Infinity;
  return {
    object, layer: "glow", memory: 0, ramp: { up: 1.2, down: 1.5 }, replacesGrey: true,
    update({ time, level, origin }) {
      object.position.copy(origin);
      // Brennt es schon, wenn man den Raum betritt, gab es kein Anfachen.
      if (level <= 0) lit = -Infinity; else if (last === 0) lit = time;
      strength.value = level * surge(time - lit);
      // Einmal auch ohne Feuer zeichnen, damit das Programm schon beim Laden übersetzt wird.
      object.visible = level > 0.01 || last === undefined;
      last = level;
    },
    dispose() { box.dispose(); material.dispose(); noise.release(); },
  };
};
