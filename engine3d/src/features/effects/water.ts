// Aufschlag eines Wasserstrahls: Spritzer, Ringe und das Lichtnetz auf dem Grund. Der Knoten liegt auf dem Wasserspiegel,
// seine Richtung zeigt hoch und vom Becken weg. `rate` ist die Zahl der Spritzer je Sekunde, `color` tönt sie.
import { Color, Group, Vector3 } from "three/webgpu";
import type { Leg } from "./ballistics.ts";
import { birthTimes, createRandom } from "./emission.ts";
import { createPool } from "./pool.ts";
import type { EffectFactory } from "./types.ts";
import { createCaustics, dropMaterial, landing, rippleMaterial, wetLight } from "./wet.ts";

const LONGEST = 0.7, RINGS = 5, REACH = 0.72;

export const water: EffectFactory = ({ emitter, shading, amount, seed }) => {
  const rate = emitter.rate * amount, light = wetLight(), tint = new Color(emitter.color ?? "#9fdcff"), center = new Vector3(), out = new Vector3();
  const drops = createPool(Math.ceil(rate * LONGEST) + 8, dropMaterial(shading, light, tint));
  const rings = createPool(Math.ceil((RINGS + rate * 0.3) * 1.4) + 4, rippleMaterial(shading, light, tint));
  const net = createCaustics(shading, light, tint, REACH, center, out), object = new Group();
  object.add(net, rings.mesh, drops.mesh);
  return {
    object, layer: "glow", memory: 1.2, ramp: { up: 0.4, down: 0.4 },
    update({ time, since, level, origin, direction, light: here }) {
      light.set(here);
      center.copy(origin);
      out.set(direction.x, 0, direction.z).normalize();
      net.visible = level > 0 || time === 0; // beim Laden immer, damit das Programm schon übersetzt ist
      for (const t of birthTimes(rate, since, time)) {
        const random = createRandom(seed * 1e6 + t * 997);
        if (random() > level) continue;
        // Kranz: Das meiste springt flach nach allen Seiten, wenig schießt hoch.
        const a = random() * 2 * Math.PI, tall = random() ** 2.5, up = 0.55 + 1.35 * tall, flat = (0.5 + 0.35 * random()) * (1 - 0.6 * tall), ring = 0.012 + 0.03 * random();
        const start: Leg = { t, p: [origin.x + Math.cos(a) * ring, origin.y + 0.003, origin.z + Math.sin(a) * ring], v: [Math.cos(a) * flat + direction.x * 0.35, up * direction.y, Math.sin(a) * flat + direction.z * 0.35] };
        const end = landing(start, { y: origin.y - 0.002 }, LONGEST);
        drops.spawn({ ...start, birth: t, life: end ? end.t - t : LONGEST, size: 0.0025 + 0.0055 * random() ** 2, seed: random() });
        if (end && random() < 0.3) rings.spawn({ ...end, birth: end.t, v: [0, 0, 0], life: 0.35 + 0.3 * random(), size: 0.03 + 0.05 * random(), seed: random() });
      }
      for (const t of birthTimes(RINGS, since, time)) {
        const random = createRandom(seed * 1e6 + t * 991);
        if (level > 0) rings.spawn({ t, birth: t, p: [origin.x + (random() - 0.5) * 0.05, origin.y, origin.z + (random() - 0.5) * 0.05], v: [0, 0, 0], life: 0.8 + 0.4 * random(), size: 0.17 + 0.1 * random(), seed: random() });
      }
      drops.update(time);
      rings.update(time);
    },
    dispose() { drops.dispose(); rings.dispose(); net.geometry.dispose(); net.material.dispose(); },
  };
};
