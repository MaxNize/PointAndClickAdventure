// Glühende Teilchen mit Schweif: Funken, Glut und später die Sterne des Feuerwerks. Ein Teilchen ist ein Strich von
// seiner Lage jetzt zu der vor `shutter` Sekunden, so lang wie auf einem Foto mit dieser Belichtung.
import { hash, max, mix, positionGeometry, sin, step, vec3, vec4, float } from "three/tsl";
import type { Node, NodeMaterial } from "three/webgpu";
import type { Air } from "./ballistics.ts";
import { particleData } from "./pool.ts";
import { beam, beamProfile, flight, glowMaterial, heatColor, type Shading } from "./shading.ts";

export type GlowingOptions = {
  air: Air;
  shutter: number;
  /** Helligkeit des Kerns bei voller Hitze, über 1 */
  power: number;
  /** Hitze bei der Geburt und Verlauf: 1 kühlt gleichmäßig ab, größer bleibt länger dunkel */
  heat: number; cooling: number;
  /** Seitliches Taumeln in m, wächst mit dem Alter */
  wander?: number;
  /** Eigene Farbe statt der Glühfarbe, `heat` läuft von 1 nach 0 */
  color?: (heat: Node<"float">, seed: Node<"float">) => Node<"vec3">;
};

const HALO = 7;

export function glowingMaterial(name: string, shading: Shading, o: GlowingOptions): NodeMaterial {
  const { leg, motion, life } = particleData();
  const age = shading.time.sub(life.x), share = age.div(life.y), alive = step(0, age).mul(step(share, 1));
  const at = (time: Node<"float">) => {
    const p = flight(leg.xyz, motion.xyz, time.sub(leg.w), o.air);
    if (!o.wander) return p;
    const a = time.sub(life.x), s = life.z.mul(40);
    return p.add(vec3(sin(a.mul(3.1).add(s)).add(sin(a.mul(7.3).add(s.mul(2.7))).mul(0.4)), 0, sin(a.mul(3.7).add(s.mul(1.9)))).mul(a.min(1)).mul(o.wander));
  };
  const head = at(shading.time), tail = at(max(leg.w, shading.time.sub(o.shutter)));
  const b = beam(shading, head, tail, motion.w.mul(0.5).mul(alive), HALO, positionGeometry.xy);
  const clip = mix(vec4(0, 0, -2, 1), b.clip, alive); // Totes fällt hinter die Kamera und kostet keinen Bildpunkt
  const heat = share.oneMinus().clamp(0, 1).pow(o.cooling).mul(o.heat).mul(mix(float(0.75), float(1), life.z)).toVarying();
  // Manche Funken zerfallen: Ihre Helligkeit zuckt, je älter, desto stärker.
  const crackle = mix(float(1), hash(shading.time.mul(47).floor().add(life.z.mul(977))).mul(1.6), step(0.6, life.z).mul(share.clamp(0, 1))).toVarying();
  const shape = b.shape.toVarying(), z = b.viewZ.toVarying(), gain = b.gain.mul(crackle).toVarying();
  const light = beamProfile(shape, HALO).mul(gain).mul(o.power).mul(shading.soft(z, 0.04));
  const tint = o.color ? o.color(heat, life.z.toVarying()) : heatColor(heat);
  return glowMaterial(name, clip, vec4(tint.mul(light), 0));
}
