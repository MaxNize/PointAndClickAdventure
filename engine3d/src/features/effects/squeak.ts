// Quietschen als Schlieren: feine goldene Bogenstücke lösen sich links und rechts vom Kopf der Maschine, laufen nach
// außen und reißen ab, wie Staub, den ein Schlag aus den Ritzen wirft. `rate` ist die Zahl der Stöße je Sekunde.
import { cameraProjectionMatrix, cos, exp, float, mix, modelViewMatrix, normalize, positionGeometry, sin, step, vec2, vec3, vec4 } from "three/tsl";
import { birthTimes, createRandom } from "./emission.ts";
import { createPool, particleData, quad } from "./pool.ts";
import { glowMaterial, type Shading } from "./shading.ts";
import type { EffectFactory } from "./types.ts";

const PER_SHOT = 22, LONGEST = 0.85;

/** `leg.xyz` Mitte, `motion` = Halbmesser, Winkel, Bogenlänge in m, Breite */
function material(shading: Shading) {
  const { leg, motion, life } = particleData(), age = shading.time.sub(life.x), share = age.div(life.y), alive = step(0, age).mul(step(share, 1));
  const u = positionGeometry.x, v = positionGeometry.y;
  // Läuft schnell los und wird langsamer. Der Bogen wird dabei flacher und zittert mit der Maschine.
  const radius = motion.x.add(float(1).sub(exp(share.mul(-2.6))).mul(mix(float(0.1), float(0.3), life.z)));
  const tremble = sin(age.mul(130).add(u.mul(5)).add(life.z.mul(60))).mul(exp(age.mul(-7))).mul(0.006);
  const angle = motion.y.add(u.mul(motion.z).mul(0.5).div(radius)).add(share.mul(life.z.sub(0.5)).mul(0.25));
  const point = (r: typeof radius) => modelViewMatrix.mul(vec4(leg.xyz.add(vec3(cos(angle).mul(r), sin(angle).mul(r).mul(0.8), sin(angle.mul(3).add(life.z.mul(9))).mul(0.05))), 1)).xyz;
  const a = point(radius.add(tremble)).toVar(), out = normalize(point(radius.add(0.05)).xy.sub(a.xy).add(vec2(1e-6, 0)));
  const least = a.z.negate().mul(shading.pixel).mul(0.8), core = motion.w.mul(0.5).max(least), wide = core.mul(4).mul(alive);
  const clip = mix(vec4(0, 0, -2, 1), cameraProjectionMatrix.mul(vec4(a.add(vec3(out.mul(v).mul(wide), 0)), 1)), alive);
  const at = u.toVarying(), across = v.toVarying(), noise = life.z.toVarying();
  const taper = at.pow2().oneMinus().clamp(0, 1).pow(1.6), broken = sin(at.mul(6).add(noise.mul(31))).mul(0.5).add(0.5).mul(0.7).add(0.3);
  const fade = share.mul(9).clamp(0, 1).mul(share.oneMinus().clamp(0, 1).pow(1.7)).mul(motion.w.mul(0.5).div(core)).toVarying();
  const light = exp(across.mul(across).mul(-7)).mul(taper).mul(broken).mul(fade).mul(shading.soft(a.z.toVarying(), 0.03));
  return glowMaterial("quietschen", clip, vec4(vec3(1, 0.56, 0.17).mul(light).mul(2.6), 0));
}

export const squeak: EffectFactory = ({ emitter, shading, amount, seed }) => {
  const count = Math.max(6, Math.round(PER_SHOT * amount));
  const pool = createPool(Math.ceil(count * Math.max(1, emitter.rate * 1.2 + 1)), material(shading), quad(10));
  return {
    object: pool.mesh, layer: "glow", memory: LONGEST + 0.35, ramp: { up: 0, down: 0 }, replacesGrey: true,
    update({ time, since, level, origin }) {
      if (level > 0) for (const shot of birthTimes(emitter.rate, since, time)) {
        const random = createRandom(seed * 1e6 + Math.round(shot * 50));
        for (let i = 0; i < count; i++) {
          const birth = shot + 0.32 * random() ** 1.6, side = i % 2 ? 0 : Math.PI;
          pool.spawn({ t: birth, birth, life: 0.35 + (LONGEST - 0.35) * random(), p: [origin.x, origin.y, origin.z], v: [0.62 + 0.2 * random(), side + (random() - 0.5) * 0.75, 0.05 + 0.2 * random() ** 2], size: 0.0022 + 0.0035 * random() ** 2, seed: random() });
        }
      }
      pool.update(time);
    },
    dispose: pool.dispose,
  };
};
