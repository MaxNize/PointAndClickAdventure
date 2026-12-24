// Programme des Feuerwerks: Sterne und Funken mit eigenem Schweif je Teilchen, Schein der Blüte und Rauch, der sie auffängt.
import { cameraProjectionMatrix, cos, exp, float, hash, length, max, mix, modelViewMatrix, positionGeometry, sin, smoothstep, step, texture, vec2, vec3, vec4 } from "three/tsl";
import type { DataTexture, Node, NodeMaterial } from "three/webgpu";
import type { Air } from "./ballistics.ts";
import { particleData } from "./pool.ts";
import type { Speck } from "./shells.ts";
import { beam, beamProfile, flight, glowMaterial, heatColor, type Shading } from "./shading.ts";

const HALO = 8;

/** Ein Teilchen trägt Schweif, Farbton und Funkeln in der freien vierten Zahl. */
export const pack = ({ trail, tone, twinkle }: Speck): number => (tone === "gold" ? 20 : 0) + (twinkle ? 10 : 0) + trail;

/** `tint` ist die Farbe der Rakete, linear. */
export function starMaterial(name: string, shading: Shading, air: Air, tint: Node<"vec3">, power: number): NodeMaterial {
  const { leg, motion, life } = particleData(), age = shading.time.sub(life.x), share = age.div(life.y), alive = step(0, age).mul(step(share, 1));
  const gold = step(19.9, life.w), rest = life.w.sub(gold.mul(20)), twinkle = step(9.9, rest), trail = rest.sub(twinkle.mul(10));
  const at = (time: Node<"float">) => flight(leg.xyz, motion.xyz, time.sub(leg.w), air);
  const b = beam(shading, at(shading.time), at(max(leg.w, shading.time.sub(trail))), motion.w.mul(0.5).mul(alive).mul(mix(float(1), float(0.6), share.clamp(0, 1))), HALO, positionGeometry.xy);
  const clip = mix(vec4(0, 0, -2, 1), b.clip, alive);
  const old = share.clamp(0, 1), heat = old.oneMinus().toVarying();
  // Am Anfang liegen alle Sterne aufeinander und gäben eine harte Scheibe, dort zeigt der Schein den Schlag.
  // Funkelnde Sterne gehen im letzten Drittel an und aus, jeder für sich.
  const strobe = mix(float(1), step(0.55, hash(shading.time.mul(31).floor().add(life.z.mul(977)))).mul(2.6), twinkle.mul(smoothstep(0.5, 0.65, old)));
  const glow = mix(heat.pow(0.36), heat.pow(0.42), gold).mul(strobe).mul(b.gain).mul(smoothstep(0, 0.06, share).mul(0.93).add(0.07)).toVarying();
  const shape = b.shape.toVarying(), z = b.viewZ.toVarying(), warm = gold.toVarying();
  // Weiß im Schlag, dann die reine Farbe. Gold glüht aus wie ein Funken.
  const flash = smoothstep(0.82, 1, heat), color = mix(mix(tint, vec3(1, 0.93, 0.8), flash.mul(0.75)), heatColor(heat.mul(0.42).add(0.55)), warm);
  const profile = beamProfile(shape, HALO).toVar();
  // Der Kern brennt weißer als sein Hof, so bleibt die Farbe satt und der Stern trotzdem hell.
  return glowMaterial(name, clip, vec4(mix(color, vec3(1), profile.clamp(0, 1).pow(3).mul(0.35)).mul(profile).mul(glow).mul(power).mul(shading.soft(z, 0.05)), 0));
}

/** Schein: runde Lichtwolke an der Blüte und an der Zündung, `size` ihr Halbmesser. `kind`: Stärke. */
export function haloMaterial(shading: Shading, tint: Node<"vec3">): NodeMaterial {
  const { leg, motion, life } = particleData(), age = shading.time.sub(life.x), share = age.div(life.y), alive = step(0, age).mul(step(share, 1)), corner = positionGeometry.xy;
  const center = modelViewMatrix.mul(vec4(leg.xyz, 1)).xyz, clip = cameraProjectionMatrix.mul(vec4(center.add(vec3(corner.mul(motion.w).mul(alive), 0)), 1));
  const r = length(corner.toVarying()).clamp(0, 1), fade = exp(share.mul(-4.5)).mul(share.oneMinus().clamp(0, 1)).mul(life.w).toVarying(), start = exp(share.mul(-22)).toVarying();
  const wide = r.oneMinus().pow(3).mul(0.34), core = exp(r.mul(r).mul(-260)).mul(start).mul(2.6);
  return glowMaterial("feuerwerksschein", clip, vec4(mix(tint, vec3(1, 0.9, 0.75), start.mul(0.6)).mul(wide.add(core)).mul(fade).mul(shading.soft(center.z.toVarying(), motion.w.toVarying().mul(0.5))), 0));
}

/** Rauch der Blüte: unsichtbar dünn, bis ihn die Sterne von innen färben, danach zieht er grau ab. */
export function smokeMaterial(shading: Shading, tint: Node<"vec3">, image: DataTexture): NodeMaterial {
  const { leg, motion, life } = particleData(), age = shading.time.sub(life.x), share = age.div(life.y).clamp(0, 1), alive = step(0, age).mul(step(age, life.y)), corner = positionGeometry.xy;
  const center = modelViewMatrix.mul(vec4(flight(leg.xyz, motion.xyz, age.max(0), { lift: 0.12, drag: 2.2 }), 1)).xyz.toVar(), radius = motion.w.mul(share.pow(0.45).mul(0.75).add(0.25)).mul(alive);
  const clip = cameraProjectionMatrix.mul(vec4(center.add(vec3(corner.mul(radius), 0)), 1));
  const turn = life.z.mul(31).add(age.mul(life.z.sub(0.5)).mul(0.5)), c = cos(turn), s = sin(turn), local = vec2(corner.x.mul(c).add(corner.y.mul(s)), corner.y.mul(c).sub(corner.x.mul(s)));
  const cell = vec2(step(0.5, life.z.mul(7).fract()), step(0.5, life.z.mul(13).fract())), texel = texture(image, local.mul(0.49).add(0.5).add(cell).mul(0.5).toVarying());
  const old = share.toVarying(), body = smoothstep(old.mul(0.5), old.mul(0.5).add(0.8), texel.r), fade = old.mul(20).clamp(0, 1).mul(old.oneMinus().pow(1.4));
  const cover = body.mul(fade).mul(0.13).mul(shading.soft(center.z.toVarying(), 0.6)).toVar(), lit = exp(age.mul(-2.6)).toVarying();
  return glowMaterial("feuerwerksrauch", clip, vec4(tint.mul(lit).mul(3.2).add(vec3(0.05, 0.045, 0.055)).mul(cover), cover));
}
