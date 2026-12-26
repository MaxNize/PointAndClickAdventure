// Die zwei Flügel des runden Tors: Halbkreise aus Eiche mit Eisenbändern. In der Mitte bleibt ein runder Durchblick, geteilt wie eine Rosette.
// Beide schwingen nach innen in den Hof. Der Clip öffnet sie, rückwärts schließt er sie. Ursprung: Mitte der Schwelle an der Torwand.
import { AnimationClip, Euler, Quaternion, QuaternionKeyframeTrack } from "three";
import { keyed } from "../kit/clip.ts";
import type { Kit, V2, V3 } from "../kit/index.ts";
import { defineAsset } from "../kit/index.ts";
import { GATE, OCULUS } from "../tore-huelle/plan.ts";

const R = GATE.r - 0.025, SILL = 0.02 - GATE.y, SECONDS = 7, OPEN = 93, DEEP = 0.11;
const arc = (r: number, from: number, to: number, n: number): V2[] => Array.from({ length: n + 1 }, (_, i) => { const t = ((from + ((to - from) * i) / n) * Math.PI) / 180; return [r * Math.cos(t), r * Math.sin(t)]; });
/** Unten endet der Flügel über dem Boden. */
const cut = (points: V2[]): V2[] => points.map(([x, y]) => [x, Math.max(y, SILL)]);

/** Ein Flügel, `s` 1 rechts, -1 links. Seine Angel ist der Ursprung. */
function leaf(kit: Kit, s: 1 | -1) {
  const flip = (points: V2[]): V2[] => (s === 1 ? points : points.map(([x, y]): V2 => [-x, y]).reverse()), move = { at: [-s * R, 0, -DEEP] as V3 };
  const half = flip(cut([...arc(R, -90, 90, 48).map(([x, y]): V2 => [Math.max(x, 0.004), y]), ...arc(OCULUS, 90, -90, 20).map(([x, y]): V2 => [Math.max(x, 0.004), y])]));
  const wood = kit.place(kit.extrude(half, { depth: DEEP, bevel: 0.004, segments: 1, rim: 0 }), move), iron = [];
  // Fugen zwischen den Bohlen als flache dunkle Leisten, Bänder strahlenförmig vom Durchblick zum Rand
  const band = (r0: number, r1: number, from: number, to: number, depth: number) => kit.place(kit.extrude(flip(cut([...arc(r1, from, to, 40), ...arc(r0, to, from, 40)])), { depth, bevel: 0.005, segments: 1, rim: 0 }), move);
  iron.push(band(R - 0.13, R, -52, 88, DEEP + 0.03), band(OCULUS, OCULUS + 0.1, -89.4, 89.4, DEEP + 0.045), band(1.24, 1.33, -89, 89, DEEP + 0.02));
  for (const deg of [-72, -36, 0, 36, 72]) {
    const t = (deg * Math.PI) / 180, from = OCULUS + 0.09, long = R - 0.06 - from, end = deg === -72 ? (-SILL) / Math.abs(Math.sin(t)) - 0.02 - from : long;
    const length = Math.min(long, end);
    iron.push(kit.place(kit.bevelBox(length, 0.075, DEEP + 0.026, { bevel: 0.005, segments: 1, rim: 0 }), { at: [s * (Math.cos(t) * (from + length / 2) - R), Math.sin(t) * (from + length / 2), -DEEP / 2 + 0.013], rotate: [0, 0, s * deg] }));
  }
  // Sprossen im Durchblick
  for (const deg of [-60, 0, 60]) { const t = (deg * Math.PI) / 180; iron.push(kit.place(kit.bevelBox(OCULUS, 0.034, 0.05, { bevel: 0.004, segments: 1, rim: 0 }), { at: [s * (Math.cos(t) * (OCULUS / 2) - R), Math.sin(t) * (OCULUS / 2), -DEEP / 2], rotate: [0, 0, s * deg] })); }
  const nails = kit.rivets([-72, -36, 0, 36, 72].flatMap((deg) => [0.75, 1.05, 1.6, 1.9].flatMap((r): V3[] => { const t = (deg * Math.PI) / 180, y = Math.sin(t) * r; return y < SILL + 0.05 ? [] : [[s * (Math.cos(t) * r - R), y, 0.026]]; })), { radius: 0.02, segments: 7 });
  const wing = kit.group(kit.mesh(wood, "holz-dunkel"), kit.mesh(kit.merge(...iron, nails), "gusseisen"));
  wing.name = s === 1 ? "fluegel-rechts" : "fluegel-links";
  wing.position.set(s * R, GATE.y, 0);
  return wing;
}

/** Öffnen: erst ein Ruck, dann lange und gleichmäßig, am Ende weich. Rückwärts läuft das Tor langsam an und fällt sanft zu. */
export const angleAt = (t: number) => keyed(t, [[0, 0], [0.9, 5], [3.4, 46], [SECONDS, OPEN]]);
const swing = (): AnimationClip => {
  const times = Array.from({ length: SECONDS * 30 + 1 }, (_, i) => i / 30), q = new Quaternion();
  return new AnimationClip("oeffnen", SECONDS, ([["links", -1], ["rechts", 1]] as const).map(([side, s]) => new QuaternionKeyframeTrack(`fluegel-${side}.quaternion`, times, times.flatMap((t) => q.setFromEuler(new Euler(0, (s * angleAt(t) * Math.PI) / 180, 0)).toArray())))).optimize();
};

export default defineAsset({
  id: "tore-fluegel",
  budget: { triangles: 14000, size: [4.35, 3.9, 0.155] },
  build(kit) {
    kit.ambient(false);
    const body = (id: string, size: V3, at: V3) => kit.hotspot(id, kit.place(kit.bevelBox(...size, { bevel: 0 }), { at }));
    return kit.group(leaf(kit, -1), leaf(kit, 1), body("hotspot-tor", [4.2, 3.8, 0.1], [0, 1.95, -0.3]), body("hotspot-gefaehrt", [1.05, 1.5, 0.1], [-1.35, 1.3, -0.15]), kit.marker("anchor", "tor-schloss", [0, 1.2, 0.05], [0, 0, 1]));
  },
  clips: () => [swing()],
});
