// Einzelne Tropfen: Einer wächst am Knoten, reißt ab, fällt auf das, was darunter liegt, und zerspringt dort mit einem
// Ring. `rate` ist die Zahl je Sekunde. Der Takt stolpert, wie bei jedem echten Hahn.
import { Color, Group } from "three/webgpu";
import type { Leg } from "./ballistics.ts";
import { birthTimes, createRandom } from "./emission.ts";
import { createPool } from "./pool.ts";
import type { EffectFactory } from "./types.ts";
import { dropMaterial, landing, rippleMaterial, wetLight } from "./wet.ts";

const LONGEST = 1.2, CROWN = 7;

export const drip: EffectFactory = ({ emitter, shading, seed, below }) => {
  const light = wetLight(), tint = new Color("#9fdcff"), room = Math.ceil(emitter.rate * 3) + 3;
  const drops = createPool(room * (CROWN + 1), dropMaterial(shading, light, tint)), rings = createPool(room * 2, rippleMaterial(shading, light, tint)), object = new Group();
  object.add(rings.mesh, drops.mesh);
  let floor: number | undefined;
  return {
    object, layer: "glow", memory: LONGEST + 1,
    update({ time, since, level, origin, light: here }) {
      light.set(here);
      floor ??= below(origin);
      if (level > 0) for (const k of birthTimes(emitter.rate, since, time)) {
        const random = createRandom(seed * 1e6 + Math.round(k * emitter.rate) * 31), birth = k + (random() * 0.5) / emitter.rate, size = 0.0075 + 0.002 * random();
        const start: Leg = { t: birth, p: [origin.x, origin.y, origin.z], v: [0, 0, 0] }, end = landing(start, { y: floor }, LONGEST);
        drops.spawn({ ...start, birth, life: end ? end.t - birth : LONGEST, size, seed: 0.95 });
        if (!end) continue;
        rings.spawn({ ...end, birth: end.t, v: [0, 0, 0], life: 0.9, size: 0.13, seed: 0 });
        for (let i = 0; i < CROWN; i++) {
          const a = (i / CROWN) * 6.283 + random(), flat = 0.25 + 0.3 * random();
          // Der letzte ist der Rückspritzer, er springt gerade hoch.
          const v: Leg["v"] = i === CROWN - 1 ? [0, 1.25, 0] : [Math.cos(a) * flat, 0.55 + 0.5 * random(), Math.sin(a) * flat];
          const hop: Leg = { t: end.t, p: [end.p[0], floor + 0.002, end.p[2]], v }, down = landing(hop, { y: floor }, LONGEST);
          drops.spawn({ ...hop, birth: hop.t, life: down ? down.t - hop.t : 0.3, size: size * (i === CROWN - 1 ? 0.6 : 0.4), seed: random() });
        }
      }
      drops.update(time);
      rings.update(time);
    },
    dispose() { drops.dispose(); rings.dispose(); },
  };
};
