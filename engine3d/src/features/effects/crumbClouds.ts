// Weiche Wolken beim Auflösen: Sie quellen an der Front auf, sinken langsam und zerfasern. Im Durchgang „glow“ nach der Kantenglättung,
// deshalb flimmern sie nie und nehmen der rauen Kante die Härte. Bilder der Wolken wie beim Dampf (steam.ts).
import { cameraProjectionMatrix, cos, mix, modelViewMatrix, normalize, positionGeometry, sin, smoothstep, step, texture, uniform, vec2, vec3, vec4, float } from "three/tsl";
import { Color, Vector3, type Mesh, type Node } from "three/webgpu";
import type { DissolveStuff } from "../../world/dissolveSchema.ts";
import type { Air } from "./ballistics.ts";
import type { LightSample } from "./lightSample.ts";
import { puffs, share } from "./noise.ts";
import { createPool, particleData } from "./pool.ts";
import { flight, glowMaterial, type Shading } from "./shading.ts";

const AIR: Air = { lift: -0.45, drag: 1.3 }, LIFE = [1.8, 3.2] as const;
/** Wolken je m² und wie viele höchstens zugleich in der Luft sind */
const PER_M2 = 60, MOST = 46;
/** Deckung einer Wolke bei `cloud` 1 */
const COVER = 0.42;
/** Die Schätzung kennt keine Schatten. Volles Lampenlicht ließe die Wolken im Dunkeln glühen, seine ganze Farbe sähe aus wie Rauch von Feuer. */
const KEY = 0.45, FADED = 0.45;
const dusty = (from: Color, to: Color, gain: number): void => { const { r, g, b } = from, grey = 0.2126 * r + 0.7152 * g + 0.0722 * b; to.setRGB(r + (grey - r) * FADED, g + (grey - g) * FADED, b + (grey - b) * FADED).multiplyScalar(gain); };

/** `area` in m², `sec`: Dauer des ganzen Wegs. Große Ziele bekommen große Wolken statt vieler. */
export function cloudsOf(area: number, sec: number, amount: number): { count: number; size: number; alive: number } {
  const most = MOST * Math.max(1, sec / LIFE[1]), count = Math.round(Math.min(area * PER_M2, most) * Math.min(1, amount));
  return { count, size: 0.13 * Math.sqrt(area) / Math.sqrt(Math.max(0.4, Math.min(1, amount))), alive: Math.min(count, MOST) };
}

export type Clouds = { readonly mesh: Mesh; birth(at: Vector3, time: number): void; update(time: number, light: LightSample): void; /** Ohne Staub in der Luft */ rest(time: number): void; clear(): void; dispose(): void };

export function createClouds({ look, size, alive, shading, random }: { look: DissolveStuff; size: number; alive: number; shading: Shading; random: () => number }): Clouds {
  const atlas = share(puffs), light = uniform(new Color()), key = uniform(new Color()), direction = uniform(new Vector3()), since = uniform(-1e5);
  const { leg, motion, life } = particleData(), age = shading.time.sub(life.x), old = age.div(life.y).clamp(0, 1), lives = step(0, age).mul(step(age, life.y)).mul(step(since, life.x));
  const drift = vec3(age.mul(look.dust.wind[0]), 0, age.mul(look.dust.wind[1])), center = modelViewMatrix.mul(vec4(flight(leg.xyz, motion.xyz, age, AIR).add(drift), 1)).xyz.toVar();
  const radius = motion.w.mul(mix(float(0.45), float(1), old.pow(0.6))).mul(lives).toVar(), turn = life.z.mul(31).add(life.z.sub(0.5).mul(age).mul(0.7)).toVar(), c = cos(turn), s = sin(turn), corner = positionGeometry.xy;
  const clip = cameraProjectionMatrix.mul(vec4(center.add(vec3(corner.mul(radius), 0)), 1)), local = vec2(corner.x.mul(c).add(corner.y.mul(s)), corner.y.mul(c).sub(corner.x.mul(s)));
  const texel = texture(atlas.value, local.mul(0.49).add(0.5).add(vec2(step(0.5, life.z.mul(7).fract()), step(0.5, life.z.mul(13).fract()))).mul(0.5).toVarying()), share01 = old.toVarying();
  const hole = share01.mul(0.55).sub(0.1), body = smoothstep(hole, hole.add(0.9), texel.r.mul(1.1).sub(texel.g.sub(0.5).mul(share01).mul(0.8))).mul(texel.r.mul(2.5).clamp(0, 1));
  const cover = body.mul(share01.mul(7).clamp(0, 1)).mul(share01.oneMinus().pow(1.3)).mul(look.cloud * COVER).mul(shading.soft(center.z.toVarying(), radius.toVarying().mul(0.8).max(0.01)));
  const tilt = texel.ba.sub(0.5).mul(2), spin = vec2(c, s).toVarying(), normal = normalize(vec3(tilt.x.mul(spin.x).sub(tilt.y.mul(spin.y)), tilt.x.mul(spin.y).add(tilt.y.mul(spin.x)), 0.8)) as unknown as Node<"vec3">;
  const toLight = normalize(modelViewMatrix.mul(vec4(direction, 0)).xyz).toVarying() as unknown as Node<"vec3">, tint = uniform(new Color(look.dark).lerp(new Color(look.color), 0.75));
  const color = (light as unknown as Node<"vec3">).add((key as unknown as Node<"vec3">).mul(normal.dot(toLight).mul(0.5).add(0.5))).mul(tint as unknown as Node<"vec3">), pool = createPool(Math.max(1, alive), glowMaterial("staubwolken", clip, vec4(color.mul(cover), cover) as never));
  const side = () => (random() - 0.5) * size * 0.8;
  return {
    mesh: pool.mesh,
    birth(at, time) { pool.spawn({ t: time, birth: time, life: LIFE[0] + (LIFE[1] - LIFE[0]) * random(), seed: random(), size: size * (0.7 + 0.6 * random()), p: [at.x, at.y, at.z], v: [side(), side() * 0.5, side()] }); },
    update(time, now) { dusty(now.ambient, light.value, 1); dusty(now.key, key.value, KEY); direction.value.copy(now.direction); pool.update(time); if (time < since.value) since.value = -1e5; },
    rest: (time) => pool.update(time),
    clear() { since.value = shading.time.value; pool.mesh.visible = false; },
    dispose() { pool.dispose(); atlas.release(); },
  };
}
