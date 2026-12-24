// Bausteine für Wasser: fliegende Tropfen, Ringe auf einer waagerechten Fläche und Kaustik. Alles nimmt das Licht am
// Knoten an (lightSample.ts), im Dunkeln leuchtet hier also nichts.
import { BackSide, BoxGeometry, Color, Mesh, type Node, type NodeMaterial, type Vector3 } from "three/webgpu";
import { cameraProjectionMatrix, cameraWorldMatrix, cos, exp, float, max, mix, modelViewMatrix, modelWorldMatrixInverse, positionGeometry, sin, smoothstep, step, uniform, vec2, vec3, vec4 } from "three/tsl";
import { flightLegs, type Air, type Leg, type Surface } from "./ballistics.ts";
import type { LightSample } from "./lightSample.ts";
import { particleData } from "./pool.ts";
import { beam, beamProfile, flight, glowMaterial, type Shading } from "./shading.ts";

export const WATER_AIR: Air = { lift: -9.81, drag: 0.6 };
const HALO = 2.6;
/** Halbmesser eines Beckens in m, nur für den Rand des Lichtnetzes */
const INNER = 0.85;

type Rgb = Node<"vec3"> & { value: Color };
const rgb = (c: Color) => uniform(c) as unknown as Rgb;
export type WetLight = { ambient: Rgb; key: Rgb; set(light: LightSample): void };
export function wetLight(): WetLight {
  const ambient = rgb(new Color(0)), key = rgb(new Color(0));
  return { ambient, key, set(light) { ambient.value.copy(light.ambient); key.value.copy(light.key); } };
}

/** Tropfen als kurzer Strich mit hellem Kern, etwa so lang wie auf einem Foto mit 1/60 s */
export function dropMaterial(shading: Shading, light: WetLight, tint: Color): NodeMaterial {
  const { leg, motion, life } = particleData(), age = shading.time.sub(life.x), alive = step(0, age).mul(step(age, life.y));
  const at = (dt: Node<"float">) => flight(leg.xyz, motion.xyz, dt, WATER_AIR), dt = shading.time.sub(leg.w);
  const b = beam(shading, at(dt), at(max(0, dt.sub(1 / 60))), motion.w.mul(0.5).mul(alive), HALO, positionGeometry.xy);
  const clip = mix(vec4(0, 0, -2, 1), b.clip, alive), glint = smoothstep(0.55, 1, life.z).mul(2.2).add(0.6).toVarying();
  const body = beamProfile(b.shape.toVarying(), HALO).mul(b.gain.toVarying()).mul(shading.soft(b.viewZ.toVarying(), 0.01)).clamp(0, 1).toVar();
  const lit = light.ambient.mul(rgb(tint)).mul(0.9).add(light.key.mul(glint));
  return glowMaterial("tropfen", clip, vec4(lit.mul(body), body.mul(0.3)));
}

/** Laufende Ringe auf der Wasserfläche. `leg.xyz` Mitte, `motion.w` größter Halbmesser */
export function rippleMaterial(shading: Shading, light: WetLight, tint: Color): NodeMaterial {
  const { leg, motion, life } = particleData(), age = shading.time.sub(life.x), share = age.div(life.y).clamp(0, 1), alive = step(0, age).mul(step(age, life.y));
  const radius = motion.w.mul(share.pow(0.7)).mul(alive), corner = positionGeometry.xy;
  const view = modelViewMatrix.mul(vec4(leg.xyz.add(vec3(corner.x.mul(radius), 0.006, corner.y.mul(radius))), 1)).xyz;
  const r = corner.toVarying().length(), ring = (at: number, wide: number) => exp(r.sub(at).div(wide).pow2().negate());
  // Vorn der hohe Kamm, dahinter ein flacher. Beide werden mit der Zeit schwächer.
  const crest = ring(0.84, 0.07).add(ring(0.56, 0.08).mul(0.45)), fade = share.oneMinus().pow(1.6).mul(share.mul(12).clamp(0, 1)).toVarying();
  const body = crest.mul(fade).mul(shading.soft(view.z.toVarying(), 0.004)).toVar();
  return glowMaterial("wasserring", cameraProjectionMatrix.mul(vec4(view, 1)), vec4(light.key.mul(0.75).add(light.ambient.mul(rgb(tint)).mul(0.8)).mul(body), body.mul(0.12)));
}

/**
 * Lichtnetz unter bewegtem Wasser, auf alles projiziert, was im Kasten um den Aufschlag liegt. `out` zeigt vom Becken
 * weg, dort endet das Netz am Rand. Über dem Spiegel liegt es schwächer, als Widerschein auf Säule und Figur.
 */
export function createCaustics(shading: Shading, light: WetLight, tint: Color, reach: number, center: Vector3, out: Vector3): Mesh<BoxGeometry, NodeMaterial> {
  const mid = uniform(center), away = uniform(out), corner = mid.add(positionGeometry), view = modelViewMatrix.mul(vec4(corner, 1)).xyz, seen = view.toVarying();
  // Ort der Szene hinter diesem Bildpunkt, raumlokal
  const point = modelWorldMatrixInverse.mul(cameraWorldMatrix).mul(vec4(seen.div(seen.z).mul(shading.sceneZ()), 1)).xyz.toVar(), off = point.sub(mid).toVar();
  // Die Höhe schiebt das Muster mit, sonst zöge es sich an der Beckenwand zu senkrechten Streifen.
  const p = point.xz.add(point.y.mul(vec2(0.9, 0.6))).mul(8.5).mod(Math.PI * 2).sub(250).toVar(), time = shading.time.mul(0.55);
  let i: Node<"vec2"> = p, sum: Node<"float"> = float(1);
  for (let n = 0; n < 4; n++) {
    const t = time.mul(1 - 3.5 / (n + 1));
    i = p.add(vec2(cos(t.sub(i.x)).add(sin(t.add(i.y))), sin(t.sub(i.y)).add(cos(t.add(i.x))))).toVar();
    sum = sum.add(vec2(p.x.div(sin(i.x.add(t)).div(0.005)), p.y.div(cos(i.y.add(t)).div(0.005))).length().max(1e-4).reciprocal());
  }
  const net = float(1.17).sub(sum.div(5).pow(1.4)).abs().pow(8).min(1.6).mul(0.5), above = smoothstep(0.015, 0.04, off.y);
  const along = off.dot(away), rim = along.add(off.xz.dot(off.xz).sub(along.pow2()).max(0).div(2 * INNER));
  const near = smoothstep(reach, reach * 0.3, off.xz.length()).mul(smoothstep(0.2, 0.15, rim)), height = mix(float(1), smoothstep(0.9, 0.05, off.y).mul(0.5).mul(smoothstep(-0.1, -0.25, rim)), above).mul(smoothstep(-0.4, -0.34, off.y));
  const glow = light.key.add(light.ambient.mul(0.5)).mul(mix(vec3(1), rgb(tint), 0.45)).mul(net.mul(near).mul(height));
  const material = glowMaterial("kaustik", cameraProjectionMatrix.mul(vec4(view, 1)), vec4(glow, 0));
  material.side = BackSide; // auch dann vollständig, wenn die Kamera im Kasten steht
  const mesh = new Mesh(new BoxGeometry(2 * reach, 1.8, 2 * reach), material);
  mesh.frustumCulled = false;
  return mesh;
}

/** Zeitpunkt und Ort, an dem ein Tropfen auftrifft, sonst `undefined` */
export function landing(start: Leg, surface: Surface, longest: number): Leg | undefined {
  return flightLegs(start, start.t + longest, WATER_AIR, [surface], { up: 0, along: 0, max: 1 })[1];
}
