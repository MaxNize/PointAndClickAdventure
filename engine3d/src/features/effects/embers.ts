// Glut, die mit der heißen Luft aufsteigt: winzige Punkte, die taumeln und verlöschen. `rate` ist die Zahl je Sekunde,
// der Knoten liegt in der Mitte des Glutbetts, seine Richtung zeigt mit dem Zug.
import type { Air } from "./ballistics.ts";
import { birthTimes, createRandom } from "./emission.ts";
import { glowingMaterial } from "./glowing.ts";
import { createPool } from "./pool.ts";
import type { EffectFactory } from "./types.ts";

const AIR: Air = { lift: 0.75, drag: 1.3 }, LONGEST = 2.6;

export const embers: EffectFactory = ({ emitter, shading, amount, seed }) => {
  const rate = emitter.rate * amount;
  const pool = createPool(Math.ceil(rate * LONGEST) + 4, glowingMaterial("glut", shading, { air: AIR, shutter: 1 / 24, power: 5, heat: 0.95, cooling: 0.7, wander: 0.045 }));
  return {
    object: pool.mesh, layer: "glow", memory: LONGEST, ramp: { up: 0.8, down: 1 },
    update({ time, since, level, origin, direction }) {
      for (const t of birthTimes(rate, since, time)) {
        const random = createRandom(seed * 1e6 + t * 997);
        if (random() > level) continue;
        const speed = 0.25 + 0.75 * random() ** 1.5, side = () => (random() - 0.5) * 0.35;
        pool.spawn({
          t, birth: t, life: 0.5 + (LONGEST - 0.5) * random() ** 1.5, size: 0.002 + 0.003 * random() ** 2, seed: random(),
          p: [origin.x + (random() - 0.5) * 0.5, origin.y + random() * 0.05, origin.z + (random() - 0.5) * 0.14],
          v: [direction.x * speed + side(), direction.y * speed, direction.z * speed + side()],
        });
      }
      pool.update(time);
    },
    dispose: pool.dispose,
  };
};
