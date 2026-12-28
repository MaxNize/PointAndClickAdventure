// Schnee auf dem Rad: Er liegt oben auf dem Reifen, solange das Tor zu ist. Wenn der Keil fällt, ruckt das Rad, und der Schnee bricht ab,
// von der Mitte nach außen. Zeiten aus tore-rad/roll.ts. Danach liegt alles unter dem Boden und bleibt dort, die Wolken schrumpfen auf nichts.
import { AnimationClip, type BufferGeometry, Group, type Object3D, Quaternion, QuaternionKeyframeTrack, Vector3, VectorKeyframeTrack } from "three";
import type { Kit, V3 } from "../kit/index.ts";
import { AXIS, GATE } from "../tore-huelle/plan.ts";
import { WEDGE, WHEEL } from "../tore-rad/roll.ts";
import { clamp, ease } from "./heights.ts";

export const FALL = { seconds: 3.4, pads: 13, dust: 18 } as const;
const MID = (WHEEL.front + WHEEL.back) / 2, SPREAD = 0.62, G = 9.81, FPS = 30;
/** Winkel des Polsters `i` neben dem Scheitel, im Bogenmaß */
const angleOf = (i: number): number => (i / (FALL.pads - 1) - 0.5) * 2 * SPREAD;
/** Wann es abbricht: der Scheitel beim ersten Ruck, die Seiten kurz danach */
export const breakAt = (i: number): number => WEDGE - 0.1 + 0.55 * Math.abs(angleOf(i)) + 0.09 * (((i * 7) % 5) / 4);
/** Mit jedem Polster stäubt feiner Schnee. Wenn das Rad anläuft, rieselt es noch einmal nach. */
const dustAt = (i: number): number => (i < FALL.pads ? breakAt(i) + 0.05 : 1.25 + 0.13 * (i - FALL.pads));

const seat = (a: number, r: number): V3 => [AXIS + r * Math.sin(a), GATE.y + r * Math.cos(a), MID];
/** Bröckeliges Stück Schnee: rundlich, unten flach */
function lump(kit: Kit, size: V3, seed: number): BufferGeometry {
  const g = kit.deform(kit.refine(kit.bevelBox(...size, { bevel: Math.min(...size) * 0.42, segments: 2, rim: 0 }), Math.min(...size) * 0.9), (p) => { const k = 0.62 + 0.8 * kit.noise(p.x * 15 + seed, p.y * 15, p.z * 15, 6); p.set(p.x * k, p.y * k, p.z * k); }, { crease: 70 });
  const painted = kit.paint(kit.paint(g, { tone: 0.3, dirt: 0.55 }), { tone: -0.3, where: ([, y]) => clamp(0.5 - y / size[1]) });
  painted.userData.painted = true;
  return painted;
}
const named = (name: string, ...children: Object3D[]): Group => { const g = new Group(); g.name = name; g.add(...children); return g; };

export function onWheel(kit: Kit): Object3D[] {
  const roll = kit.rng("rieseln"), wide = (2 * SPREAD * WHEEL.r) / (FALL.pads - 1);
  const pads = Array.from({ length: FALL.pads }, (_, i) => { const a = angleOf(i), high = 0.05 * (1 - (a / SPREAD) ** 2 * 0.75) * (0.8 + 0.5 * roll()), g = named(`polster-${i}`, kit.mesh(lump(kit, [wide * 1.12, high + 0.03, WHEEL.front - WHEEL.back - 0.01], i), "wasser-schnee")); g.position.set(...seat(a, WHEEL.r + high * 0.35)); g.rotation.z = -a; return g; });
  // Feiner Schnee: Wolken loser Körner. Vorher stecken sie unsichtbar klein hinter dem Kranz.
  const dust = Array.from({ length: FALL.dust }, (_, i) => { const grains = Array.from({ length: 64 }, () => kit.place(kit.bevelBox(1, 0.8, 1, { bevel: 0 }), { at: [0.17 * (roll() + roll() - 1), 0.3 * (roll() + roll() - 1), 0.12 * (roll() - 0.5)], scale: 0.0035 + 0.011 * roll() ** 3, rotate: [90 * roll(), 90 * roll(), 0] })), g = named(`staub-${i}`, kit.mesh(kit.paint(kit.merge(...grains), { tone: -0.1 }), "wasser-schnee")); g.position.set(...dustSeat(i)); g.scale.setScalar(0.001); return g; });
  return [...pads, ...dust];
}
const dustSeat = (i: number): V3 => { const [x, y, z] = seat(i < FALL.pads ? angleOf(i) : 0.42 * (i - FALL.pads - 2), WHEEL.r - 0.02); return [x, y, z - 0.1]; };

export function falling(): AnimationClip {
  const times = Array.from({ length: Math.round(FALL.seconds * FPS) + 1 }, (_, i) => i / FPS), q = new Quaternion(), axis = new Vector3();
  const pads = Array.from({ length: FALL.pads }, (_, i) => {
    const a = angleOf(i), from = seat(a, WHEEL.r + 0.018), start = breakAt(i), side = Math.sin(i * 2.7), out = 0.22 + 0.12 * Math.cos(i * 1.9);
    // Erst rutscht es über die Vorderkante, dann fällt es und zerbröselt dabei zu feinem Schnee.
    const at = (t: number): V3 => { const s = Math.max(0, t - start), slide = clamp(s / 0.22) ** 2, f = Math.max(0, s - 0.16); return [from[0] + 0.1 * side * f, Math.max(-0.4, from[1] - 0.02 * slide - 0.5 * G * 0.86 * f * f), from[2] + 0.12 * slide + out * f]; };
    return [new VectorKeyframeTrack(`polster-${i}.position`, times, times.flatMap(at)), new VectorKeyframeTrack(`polster-${i}.scale`, times, times.flatMap((t) => { const k = 1 - 0.93 * clamp((t - start - 0.05) / 0.42) ** 0.7; return [k, k, k]; })), new QuaternionKeyframeTrack(`polster-${i}.quaternion`, times, times.flatMap((t) => { const f = Math.max(0, t - start - 0.05); return q.setFromAxisAngle(axis.set(1, 0, 0.3 * side).normalize(), Math.min(4, 2.6 * f)).multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), -a)).toArray(); }))];
  });
  const dust = Array.from({ length: FALL.dust }, (_, i) => {
    const [x, y, z] = dustSeat(i), start = dustAt(i), at = (t: number): V3 => { const s = Math.max(0, t - start); return [x + 0.12 * s, Math.max(-0.6, y - 2.3 * s - 0.9 * s * s), z + 0.42 * clamp(s / 0.3)]; };
    return [new VectorKeyframeTrack(`staub-${i}.position`, times, times.flatMap(at)), new VectorKeyframeTrack(`staub-${i}.scale`, times, times.flatMap((t) => { const s = t - start, k = s <= 0 ? 0.001 : Math.max(0.001, (0.5 + 1.3 * clamp(s / 1.2)) * (1 - ease(1.05, 1.5, s))); return [k, k * (1 + 1.4 * clamp(s)), k]; }))];
  });
  return new AnimationClip("rieseln", FALL.seconds, [...pads.flat(), ...dust.flat()]).optimize();
}
