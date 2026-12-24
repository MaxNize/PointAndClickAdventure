// Funkenstoß beim Schlag: heiße Späne spritzen rundum flach weg, fallen, prallen von Tisch und Boden ab und verglühen.
// Der Knoten sitzt auf der Schlagfläche. `burst.count` ist die Zahl der Funken in „Hoch“, `rate` Funken je Sekunde ohne
// Stoß (Schleifen, Kurzschluss).
import { Group } from "three/webgpu";
import { exp, length, positionGeometry, step, vec3, vec4, cameraProjectionMatrix, modelViewMatrix, vec2 } from "three/tsl";
import { flightLegs, type Air, type Bounce, type Leg, type Surface, type V3 } from "./ballistics.ts";
import { birthTimes, createRandom } from "./emission.ts";
import { glowingMaterial } from "./glowing.ts";
import { createPool, particleData } from "./pool.ts";
import { glowMaterial, type Shading } from "./shading.ts";
import type { EffectFactory } from "./types.ts";

const AIR: Air = { lift: -9.81, drag: 1.5 }, BOUNCE: Bounce = { up: 0.42, along: 0.62, max: 3 };
/** Schlagfläche um den Knoten, halbe Kantenlänge in m. Was auf ihr landet, hüpft noch einmal. */
const TABLE = 0.3;
const LONGEST = 1.25;

/** Kurzer heißer Schein an der Trennfuge, breit und flach */
function flareMaterial(shading: Shading) {
  const { leg, motion, life } = particleData(), age = shading.time.sub(life.x), alive = step(0, age).mul(step(age, life.y));
  const center = modelViewMatrix.mul(vec4(leg.xyz, 1)).xyz, corner = positionGeometry.xy;
  const clip = cameraProjectionMatrix.mul(vec4(center.add(vec3(corner.mul(motion.w).mul(vec2(1, 0.5)).mul(alive), 0.12)), 1));
  const r = length(corner.toVarying()).oneMinus().clamp(0, 1), fade = exp(age.mul(-22)).toVarying();
  return glowMaterial("funkenschein", clip, vec4(vec3(1, 0.42, 0.1).mul(r.pow(2.2)).mul(fade).mul(0.9).mul(shading.soft(center.z.toVarying(), 0.15)), 0));
}

export const sparks: EffectFactory = ({ emitter, shading, amount, seed }) => {
  const count = Math.round((emitter.burst?.count ?? 0) * amount), perBurst = Math.max(count, Math.ceil(emitter.rate * amount * LONGEST));
  const pool = createPool(Math.max(8, Math.ceil(perBurst * 2.2)), glowingMaterial("funken", shading, { air: AIR, shutter: 1 / 40, power: 9, heat: 1, cooling: 0.8 }));
  const flare = createPool(2, flareMaterial(shading));
  const object = new Group();
  object.add(flare.mesh, pool.mesh);

  function spark(birth: number, at: V3, surfaces: readonly Surface[], random: () => number) {
    // Meist flach und schnell, einzelne steil. Nach vorn etwas mehr als nach hinten, dort steht das Gestell.
    const angle = random() < 0.62 ? random() * Math.PI : random() * 2 * Math.PI, steep = 0.1 + 1.15 * random() ** 2.2, speed = 1.2 + 4.6 * random() ** 1.7;
    const [c, s] = [Math.cos(angle), Math.sin(angle)], ring = 0.1 + 0.14 * random();
    const v: V3 = [c * Math.cos(steep) * speed, Math.sin(steep) * speed * 0.9 + 0.35, s * Math.cos(steep) * speed];
    const life = 0.22 + (LONGEST - 0.22) * random() ** 1.6, start: Leg = { t: birth, p: [at[0] + c * ring, at[1] + 0.012, at[2] + s * ring], v };
    const [first, ...rest] = flightLegs(start, birth + life, AIR, surfaces, BOUNCE, random);
    pool.spawn({ ...first!, birth, life, size: 0.0018 + 0.0032 * random() ** 2, seed: random() }, rest);
  }

  return {
    object, layer: "glow", memory: LONGEST, replacesGrey: true,
    // Harter Schlag, dann glimmt der Schein mit den letzten Funken aus.
    flash: (age) => (age < 0 ? 0 : Math.min(1, age / 0.012) * (0.82 * Math.exp(-age / 0.055) + 0.18 * Math.exp(-age / 0.3))),
    update({ time, since, level, hits, origin }) {
      const at = origin.toArray() as V3;
      const surfaces: Surface[] = [{ y: 0 }, { y: at[1] - 0.004, x: [at[0] - TABLE, at[0] + TABLE], z: [at[2] - TABLE, at[2] + TABLE] }];
      for (const t of hits) {
        const random = createRandom(seed * 1e6 + Math.round(t * 50));
        flare.spawn({ t, birth: t, life: 0.25, p: at, v: [0, 0, 0], size: 0.55, seed: random() });
        for (let i = 0; i < count; i++) spark(t + 0.012 * random(), at, surfaces, random);
      }
      if (level > 0) for (const t of birthTimes(emitter.rate * amount, since, time)) spark(t, at, surfaces, createRandom(seed * 1e6 + t * 997));
      pool.update(time);
      flare.update(time);
    },
    dispose() { pool.dispose(); flare.dispose(); },
  };
};
