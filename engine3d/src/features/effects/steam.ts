// Dampf: ein scharfer Strahl aus Knoten und Richtung, der bremst, aufquillt, steigt und zerfasert. Er nimmt das Licht des
// Raums an, im Gegenlicht leuchtet sein Rand. `rate` ist die Zahl der Schwaden je Sekunde.
import { cameraProjectionMatrix, cos, float, mix, modelViewMatrix, normalize, positionGeometry, sin, smoothstep, step, texture, uniform, vec2, vec3, vec4 } from "three/tsl";
import { Color, MathUtils, Vector3, type DataTexture } from "three/webgpu";
import type { Air } from "./ballistics.ts";
import { birthTimes, createRandom } from "./emission.ts";
import { puffs, share } from "./noise.ts";
import { createPool, particleData } from "./pool.ts";
import { flight, glowMaterial, type Shading } from "./shading.ts";
import type { EffectFactory } from "./types.ts";

const AIR: Air = { lift: 1.5, drag: 2.6 }, LONGEST = 2.6;

function material(shading: Shading, image: DataTexture) {
  const ambient = uniform(new Color()), key = uniform(new Color()), direction = uniform(new Vector3());
  // Das Licht kommt in Raumachsen, die Schwaden stehen quer zur Kamera: Ihre Neigung gilt in Kameraachsen.
  const toLight = normalize(modelViewMatrix.mul(vec4(direction, 0)).xyz).toVarying();
  const { leg, motion, life } = particleData(), age = shading.time.sub(life.x), share = age.div(life.y).clamp(0, 1), alive = step(0, age).mul(step(age, life.y));
  const s = life.z.mul(50), drift = vec3(sin(age.mul(1.9).add(s)), sin(age.mul(1.3).add(s.mul(3))).mul(0.4), sin(age.mul(1.6).add(s.mul(2)))).mul(age.mul(0.07));
  const center = modelViewMatrix.mul(vec4(flight(leg.xyz, motion.xyz, age, AIR).add(drift), 1)).xyz.toVar();
  // Am Austritt fingerdünn, dann quillt die Wolke auf.
  const radius = motion.w.mul(mix(float(0.13), float(1), share.pow(0.75))).mul(alive).toVar();
  const turn = life.z.mul(31).add(life.z.sub(0.5).mul(age).mul(1.3)).toVar(), c = cos(turn), n = sin(turn), corner = positionGeometry.xy;
  const clip = cameraProjectionMatrix.mul(vec4(center.add(vec3(corner.mul(radius), 0)), 1));
  const local = vec2(corner.x.mul(c).add(corner.y.mul(n)), corner.y.mul(c).sub(corner.x.mul(n)));
  const cell = vec2(step(0.5, life.z.mul(7).fract()), step(0.5, life.z.mul(13).fract()));
  const texel = texture(image, local.mul(0.49).add(0.5).add(cell).mul(0.5).toVarying());
  const old = share.toVarying(), spin = vec2(c, n).toVarying(), wide = radius.toVarying();
  // Alt heißt löchrig: Was dünn ist, verschwindet zuerst, der Rand bleibt fein statt nur blasser zu werden.
  const hole = mix(float(-0.1), float(0.6), old.pow(0.8)), body = smoothstep(hole, hole.add(0.85), texel.r.mul(1.15).sub(texel.g.sub(0.5).mul(old).mul(0.9))).mul(texel.r.mul(3).clamp(0, 1));
  const fade = old.mul(14).clamp(0, 1).mul(old.oneMinus().clamp(0, 1).pow(1.2)), cover = body.mul(fade).mul(0.36).mul(shading.soft(center.z.toVarying(), wide.mul(0.8).max(0.03))).toVar();
  const tilt = texel.ba.sub(0.5).mul(2), slope = vec2(tilt.x.mul(spin.x).sub(tilt.y.mul(spin.y)), tilt.x.mul(spin.y).add(tilt.y.mul(spin.x)));
  const normal = normalize(vec3(slope.mul(0.75), 0.75));
  // Halb umlaufendes Licht, dazu das, was von hinten durch dünne Ränder kommt.
  const lit = normal.dot(toLight).mul(0.5).add(0.5).pow(1.4), through = toLight.z.negate().clamp(0, 1).mul(texel.r.oneMinus().clamp(0, 1).pow(1.5)).mul(1.1);
  const color = ambient.mul(normal.y.mul(0.22).add(0.78)).add(key.mul(lit.mul(1.1).add(through)));
  return { material: glowMaterial("dampf", clip, vec4(color.mul(vec3(0.92, 0.88, 0.85)).mul(cover), cover)), ambient, key, direction };
}

/** 0 für gewöhnliches Licht, 1 für fast einfarbiges wie den Kegel einer Warnlampe. Ungedämpft sähe Dampf darin aus wie Feuer. */
export function pureness({ r, g, b }: Color): number {
  const top = Math.max(r, g, b);
  return top > 0 ? MathUtils.smoothstep(1 - Math.min(r, g, b) / top, 0.93, 0.975) : 0;
}

export const steam: EffectFactory = ({ emitter, shading, amount, seed }) => {
  const atlas = share(puffs), look = material(shading, atlas.value);
  const thick = 1 / Math.sqrt(Math.max(0.3, amount)), rate = emitter.rate * amount; // weniger Schwaden sind dafür größer
  const pool = createPool(Math.ceil(rate * LONGEST) + 4, look.material);
  return {
    object: pool.mesh, layer: "glow", memory: LONGEST, ramp: { up: 1.6, down: 0.9 }, replacesGrey: true,
    update({ time, since, level, origin, direction, light }) {
      for (const t of birthTimes(rate, since, time)) {
        const random = createRandom(seed * 1e6 + t * 997);
        // Der Druck schwankt, der Strahl pustet statt gleichmäßig zu rauchen.
        const push = level * (0.7 + 0.3 * Math.sin(t * 5.1 + seed * 9) + 0.25 * Math.sin(t * 12.7 + seed * 4));
        if (random() > Math.min(1, push * 1.4)) continue;
        const speed = 2.6 * (0.55 + 0.45 * push) * (0.85 + 0.3 * random()), side = () => (random() - 0.5) * 0.5;
        pool.spawn({
          t, birth: t, life: (1.3 + (LONGEST - 1.3) * random()) * (0.6 + 0.4 * level), seed: random(), size: (0.27 + 0.27 * random()) * thick,
          p: [origin.x + direction.x * 0.02, origin.y + direction.y * 0.02, origin.z + direction.z * 0.02], v: [direction.x * speed + side(), direction.y * speed, direction.z * speed + side()],
        });
      }
      look.ambient.value.copy(light.ambient);
      look.key.value.copy(light.key).multiplyScalar(1 - 0.85 * pureness(light.key));
      look.direction.value.copy(light.direction);
      pool.update(time);
    },
    dispose() { pool.dispose(); atlas.release(); },
  };
};
