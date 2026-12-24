// Feuerwerk. Mit `burst` eine Rakete: Der Knoten ist die Mitte ihrer Blüte, seine Richtung die Flugrichtung, sie startet
// darunter auf dem Boden, sobald die Phase `burst.at` erreicht, und blüht 0,6 s später. `rate` ist dann der Halbmesser der
// Blüte in m, `count` die Zahl der Sterne. Liegt der Knoten draußen vor dem Tor, steigt sie von ihm auf. Ohne `burst` eine Wunderkerze (sparkler.ts), `rate` Funken je Sekunde.
import { uniform } from "three/tsl";
import { Color, Group, Vector3 } from "three/webgpu";
import { positionAt, type V3 } from "./ballistics.ts";
import { createRandom } from "./emission.ts";
import { puffs, share } from "./noise.ts";
import { createPool } from "./pool.ts";
import { blast, CLIMB, createShot, FORMS, RISE, ROCKET, SPARK, STAR, type Shot, type Speck } from "./shells.ts";
import { sparkler } from "./sparkler.ts";
import { haloMaterial, pack, smokeMaterial, starMaterial } from "./starlight.ts";
import type { EffectFactory } from "./types.ts";

const PUFFS = 5;

export const firework: EffectFactory = (host) => (host.emitter.burst ? rocket(host) : sparkler(host));

const rocket: EffectFactory = ({ name, emitter, shading, amount, seed, room }) => {
  const color = new Color(emitter.color ?? "#ffc83a"), tint = uniform(new Vector3(color.r, color.g, color.b)), count = Math.max(12, Math.round(emitter.burst!.count * amount)), smoke = share(puffs);
  // Ein Schuss lebt 2,8 s, der nächste kommt nach 2,2 s: Zwei passen immer hinein.
  const stars = createPool(Math.ceil(count * 1.6) * 2, starMaterial("feuerwerk", shading, STAR, tint, 3.4));
  const heads = createPool(3, starMaterial("rakete", shading, ROCKET, tint, 8));
  const sparks = createPool(Math.ceil(count * 1.95) * 2, starMaterial("feuerwerksfunken", shading, SPARK, tint, 3.2));
  const halos = createPool(6, haloMaterial(shading, tint)), clouds = createPool(PUFFS * 2 + 2, smokeMaterial(shading, tint, smoke.value));
  const object = new Group();
  object.add(clouds.mesh, halos.mesh, sparks.mesh, heads.mesh, stars.mesh);
  // Jede Rakete beginnt mit einer anderen Form und wechselt sie je Schuss, so zeigt der Himmel nie zweimal dasselbe.
  let turn = Number(/\d+$/.exec(name)?.[0] ?? 0), shots: Shot[] = [];
  const put = (pool: ReturnType<typeof createPool>, s: Speck) => pool.spawn({ ...s, kind: pack(s) }, s.later);
  return {
    object, layer: "glow", memory: 0, replacesGrey: true,
    lamp(time, out) {
      // Im Aufstieg zieht die Rakete ein kleines Licht mit, dann schlägt es auf.
      let best = 0;
      for (const { rocket: r, bloom } of shots) {
        const rising = time >= r.t && time < bloom.t, v = rising ? 0.1 : blast(time - bloom.t);
        if (v <= best) continue;
        best = v;
        out.position.set(...(rising ? positionAt(r, time - r.t, ROCKET) : bloom.p));
      }
      out.color.copy(color);
      return best;
    },
    update({ time, hits, origin, direction }) {
      const at = origin.toArray() as V3, far = at[0] < room.min[0] || at[0] > room.max[0] || at[2] < room.min[2] || at[2] > room.max[2];
      shots = shots.filter((s) => time - s.bloom.t < 3);
      for (const t of hits) {
        const random = createRandom(seed * 1e6 + Math.round(t * 50)), wide = far ? 0.8 : 0.22, target: V3 = [at[0] + (random() - 0.5) * wide * 2, at[1] + (far ? CLIMB : 0) + (random() - 0.5) * wide, at[2] + (random() - 0.5) * wide * 2];
        const shot = createShot({ t, target, direction: direction.toArray() as V3, radius: emitter.rate, count, form: FORMS[turn++ % FORMS.length]!, far, ground: far ? at[1] : 0, random });
        const [head, ...bloom] = shot.stars, still = { v: [0, 0, 0] as V3, seed: random() }, open = t + RISE;
        put(heads, head!);
        for (const s of bloom) put(stars, s);
        for (const s of shot.sparks) put(sparks, s);
        if (!far) halos.spawn({ ...still, t, birth: t, p: [shot.rocket.p[0], 0.12, shot.rocket.p[2]], life: 0.6, size: 0.6, kind: 0.8 });
        halos.spawn({ ...still, t: open, birth: open, p: shot.bloom.p, life: 1.1, size: emitter.rate * 1.7, kind: 1 });
        for (let i = 0; i < PUFFS; i++) {
          const a = 2 * Math.PI * (i / PUFFS + random() * 0.1), v = emitter.rate * 1.1;
          clouds.spawn({ t: open, birth: open, p: shot.bloom.p, v: [Math.cos(a) * v, (random() - 0.4) * v, Math.sin(a) * v], life: 2, size: emitter.rate * (0.6 + 0.25 * random()), seed: random() });
        }
        if (!far) shots.push(shot); // die fernen leuchten nicht herein
      }
      for (const pool of [stars, heads, sparks, halos, clouds]) pool.update(time);
    },
    dispose() { for (const pool of [stars, heads, sparks, halos, clouds]) pool.dispose(); smoke.release(); },
  };
};
