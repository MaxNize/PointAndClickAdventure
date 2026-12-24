// Wunderkerze: Aus einem glühenden Punkt am Draht schießen kurze, gerade Funken nach allen Seiten, viele zerspringen am Ende
// noch einmal zu einem Sternchen. Einzelne Tropfen fallen und hüpfen. Der Knoten ist das untere Ende des Drahts, seine
// Richtung zeigt den Draht entlang. `rate`: Funken je Sekunde.
import { uniform } from "three/tsl";
import { Color, Group, Vector3 } from "three/webgpu";
import { flightLegs, positionAt, type Air, type Surface, type V3 } from "./ballistics.ts";
import { birthTimes, createRandom } from "./emission.ts";
import { createPool } from "./pool.ts";
import { SPARK } from "./shells.ts";
import { haloMaterial, pack, starMaterial } from "./starlight.ts";
import type { EffectFactory } from "./types.ts";

const FLY: Air = { lift: -3, drag: 5.5 }, FLOOR: Surface[] = [{ y: 0.004 }], WIRE = 0.15, LONGEST = 1.3, HALOS = 24;
/** Der Draht ist ein stehendes Teilchen: Sein Schweif reicht in dieser Zeit vom Fuß bis zur Spitze. */
const STAND = 0.2;

export const sparkler: EffectFactory = ({ emitter, shading, amount, seed }) => {
  const rate = emitter.rate * amount, color = new Color(emitter.color ?? "#ffd9a0"), tint = uniform(new Vector3(color.r, color.g, color.b)), still: V3 = [0, 0, 0];
  const sparks = createPool(Math.ceil(rate * 1.1) + 8, starMaterial("wunderkerze", shading, FLY, tint, 4.5)), wire = createPool(1, starMaterial("wunderkerzendraht", shading, { lift: 0, drag: 0.001 }, tint, 5));
  const drops = createPool(Math.ceil(rate * 0.05 * LONGEST) + 4, starMaterial("wunderkerzentropfen", shading, SPARK, tint, 3.5));
  const halo = createPool(12, haloMaterial(shading, tint)), object = new Group();
  object.add(halo.mesh, wire.mesh, drops.mesh, sparks.mesh);
  let glow = 0;
  const tip = { x: 0, y: 0, z: 0 };
  return {
    object, layer: "glow", memory: LONGEST, ramp: { up: 0.35, down: 1.2 },
    lamp(_time, out) { out.position.set(tip.x, tip.y, tip.z); out.color.copy(color); return glow; },
    update({ time, since, level, origin, direction }) {
      const to = origin.clone().addScaledVector(direction, WIRE), at = to.toArray() as V3;
      Object.assign(tip, { x: at[0], y: at[1], z: at[2] });
      const flicker = createRandom(seed * 1e6 + Math.floor(time * 24));
      glow = level * (0.13 + 0.05 * flicker());
      if (level > 0) {
        wire.spawn({ t: time - STAND, birth: time - STAND, p: origin.toArray() as V3, v: direction.clone().multiplyScalar(WIRE / STAND).toArray() as V3, life: STAND * 1.3, size: 0.005, seed: 0, kind: STAND });
        for (const t of birthTimes(rate, since, time)) {
          const random = createRandom(seed * 1e6 + t * 997);
          if (random() > level) continue;
          const h = 2 * random() - 1, a = 2 * Math.PI * random(), r = Math.sqrt(1 - h * h), out: V3 = [r * Math.cos(a), h, r * Math.sin(a)];
          const drop = random() < 0.04, speed = drop ? 0.5 + random() : 1.4 + 3.4 * random() ** 1.5, life = drop ? LONGEST * (0.6 + 0.4 * random()) : 0.09 + 0.2 * random();
          const start = { t, p: at, v: [out[0] * speed, out[1] * speed, out[2] * speed] as V3 }, look = { seed: random(), tone: "gold" as const, twinkle: false, later: [] };
          const [first, ...later] = drop ? flightLegs(start, t + life, SPARK, FLOOR, { up: 0.4, along: 0.6, max: 2 }, random) : [start];
          (drop ? drops : sparks).spawn({ ...first!, birth: t, life, size: drop ? 0.012 : 0.009, seed: look.seed, kind: pack({ ...start, ...look, birth: t, life, size: 0, trail: drop ? 0.03 : 0.05 }) }, later);
          if (drop || random() > 0.4) continue;
          const end = positionAt(start, life, FLY), turn = random() * 6;
          for (let k = 0; k < 4; k++) {
            const w = turn + k * 1.57, v = 0.9 + 0.5 * random(), leg = { t: t + life, p: end, v: [Math.cos(w) * v, Math.sin(w) * v, (random() - 0.5) * v] as V3 };
            sparks.spawn({ ...leg, birth: leg.t, life: 0.07 + 0.06 * random(), size: 0.006, seed: random(), kind: pack({ ...leg, ...look, birth: 0, life: 0, size: 0, trail: 0.03 }) });
          }
        }
        for (const t of birthTimes(HALOS, since, time)) {
          const random = createRandom(seed * 1e6 + t * 991);
          halo.spawn({ t, birth: t, p: at, v: still, life: 0.3, size: 0.38 + 0.12 * random(), seed: random(), kind: level * (0.35 + 0.35 * random()) });
        }
      }
      sparks.update(time);
      halo.update(time);
      drops.update(time);
      wire.update(time);
    },
    dispose() { for (const pool of [sparks, halo, wire, drops]) pool.dispose(); },
  };
};
