// Atem in der Kälte: kleine, kühle Wolken vor einem Mund. Jeder Atemzug ist ein kurzer Hauch, danach ist Pause. `rate` ist die Zahl
// der Atemzüge je Sekunde (ruhig atmend rund 0,25), der Knoten der Mund, seine Richtung der Blick. Jeder atmet zu seiner eigenen Zeit.
import { cameraProjectionMatrix, cos, float, mix, modelViewMatrix, positionGeometry, sin, smoothstep, step, texture, uniform, vec2, vec3, vec4 } from "three/tsl";
import { Color, type DataTexture } from "three/webgpu";
import type { Air } from "./ballistics.ts";
import { birthTimes, createRandom } from "./emission.ts";
import { puffs, share } from "./noise.ts";
import { createPool, particleData } from "./pool.ts";
import { flight, glowMaterial, type Shading } from "./shading.ts";
import type { EffectFactory } from "./types.ts";

const AIR: Air = { lift: 0.16, drag: 2.3 }, LONGEST = 1.9;
/** Ausatmen: Dauer (s) und Schwaden je Atemzug */
export const EXHALE = { seconds: 1.1, puffs: 11 } as const;
/** Eigene Farbe des Atems. Das Licht am Ort färbt ihn nur zu diesem Anteil, sonst glühte er vor dem Stein wie Rauch. */
const COOL = new Color("#bccbe6"), TINTED = 0.12;

/** Zeitpunkte der Schwaden in (since, time] und ihre Stelle im Atemzug, 0 bis 1. `seed` verschiebt den Takt je Mund. */
export function breathTimes(rate: number, seed: number, since: number, time: number): { t: number; at: number }[] {
  if (rate <= 0) return [];
  const late = createRandom(seed * 7919 + 17)() / rate;
  return birthTimes(rate, since - late - EXHALE.seconds, time - late).flatMap((start) => Array.from({ length: EXHALE.puffs }, (_, i) => ({ t: start + late + (i / EXHALE.puffs) * EXHALE.seconds, at: i / (EXHALE.puffs - 1) }))).filter(({ t }) => t > since && t <= time);
}

function material(shading: Shading, image: DataTexture) {
  const tint = uniform(new Color());
  const { leg, motion, life } = particleData(), age = shading.time.sub(life.x), old = age.div(life.y).clamp(0, 1).toVar(), alive = step(0, age).mul(step(age, life.y));
  const center = modelViewMatrix.mul(vec4(flight(leg.xyz, motion.xyz, age, AIR), 1)).xyz.toVar(), radius = motion.w.mul(mix(float(0.22), float(1), old.pow(0.6))).mul(alive).toVar();
  const turn = life.z.mul(31).add(life.z.sub(0.5).mul(age).mul(0.8)).toVar(), c = cos(turn), n = sin(turn), corner = positionGeometry.xy;
  const clip = cameraProjectionMatrix.mul(vec4(center.add(vec3(corner.mul(radius), 0)), 1)), local = vec2(corner.x.mul(c).add(corner.y.mul(n)), corner.y.mul(c).sub(corner.x.mul(n)));
  const cell = vec2(step(0.5, life.z.mul(7).fract()), step(0.5, life.z.mul(13).fract())), texel = texture(image, local.mul(0.49).add(0.5).add(cell).mul(0.5).toVarying());
  const faded = old.toVarying(), body = smoothstep(mix(float(-0.1), float(0.55), faded), float(1), texel.r.mul(1.1)), fade = faded.mul(9).clamp(0, 1).mul(faded.oneMinus().pow(1.6));
  const cover = body.mul(fade).mul(0.46).mul(shading.soft(center.z.toVarying(), 0.03)).toVar();
  return { material: glowMaterial("atem", clip, vec4(tint.mul(cover), cover)), tint };
}

export const breath: EffectFactory = ({ emitter, shading, seed }) => {
  const atlas = share(puffs), look = material(shading, atlas.value), lit = new Color();
  const pool = createPool(Math.ceil(EXHALE.puffs * (emitter.rate * LONGEST + 2)), look.material);
  return {
    object: pool.mesh, layer: "glow", memory: LONGEST, ramp: { up: 0.4, down: 0.4 },
    update({ time, since, level, origin, direction, light }) {
      for (const { t, at } of breathTimes(emitter.rate, seed, since, time)) {
        if (level < 0.5) continue;
        const random = createRandom(seed * 1e6 + t * 997), side = () => (random() - 0.5) * 0.09, speed = 0.52 * (0.35 + 0.65 * Math.sin(Math.PI * (0.15 + 0.85 * at)));
        pool.spawn({
          t, birth: t, life: 1.1 + (LONGEST - 1.1) * random(), seed: random(), size: 0.092 + 0.055 * random(),
          p: [origin.x, origin.y, origin.z], v: [direction.x * speed + side(), direction.y * speed + side(), direction.z * speed + side()],
        });
      }
      look.tint.value.copy(COOL).multiplyScalar(0.62).lerp(lit.copy(light.ambient).add(light.key), TINTED);
      pool.update(time);
    },
    dispose() { pool.dispose(); atlas.release(); },
  };
};
