// Nur für Tests in Node: Skelett mit vier Mantelketten und einfachen Clips, gebaut mit dem Figuren-Baukasten.
import { createKit } from "../../assets-src/kit/index.ts";
import type { SkinnedPart } from "../../assets-src/kit/rig.ts";
import { createCharacterRig, figureSchema } from "./characterRig.ts";

export const spec = (change: object = {}) => figureSchema.parse({
  schemaVersion: 1, id: "test", height: 1.7, maxWidth: 0.6, look: { yaw: 70, pitch: 30, seconds: 0.4, share: { chest: 0.15, neck: 0.3, head: 0.55 } },
  chains: [{ name: "coat", stiff: [90, 26], damping: 5, air: 2, weight: 0.9, margin: 0.01, rings: [[0, 1]] }], capsules: [{ from: "thigh_l", to: "shin_l", radius: 0.045 }, { from: "thigh_r", to: "shin_r", radius: 0.045 }], ...change,
});
/** Skelett mit vier Mantelketten, zwei vorn, zwei hinten, und einfachen Clips, noch ohne Laufzeit. */
export function body(/** Ärmel und Hände als Kästen, damit im Sitzen etwas auf der Platte liegt */ sleeves = false) {
  const { kit } = createKit("rig-test"), r = kit.rig(kit.humanoid({ hips: 0.6, knee: 0.31, ankle: 0.07, spine: 0.73, chest: 0.93, neck: 1.22, head: 1.27, jaw: [0, 1.37, 0.03], leg: 0.054, collar: 0.054, shoulder: 0.168, shoulderHeight: 1.184, elbow: 0.285, wrist: 0.535, toe: 0.062, toeHeight: 0.018 }));
  [[-0.06, 0.1], [0.06, 0.1], [0.06, -0.1], [-0.06, -0.1]].forEach(([x, z], n) => r.chain(`coat_${n}`, "hips", [[x, 0.8, z], [x, 0.6, z * 1.2], [x, 0.4, z * 1.4], [x, 0.25, z * 1.5]]));
  for (const side of ["l", "r"] as const) { const [x, y, z] = r.at(`hand_${side}`); r.hang(`hand_${side}`, kit.marker("anchor", `griff-${side}`, [x, y - 0.075, z])); }
  const arms = sleeves ? (["l", "r"] as const).flatMap((s) => [["hand", 0.05, 0.03], ["forearm", 0.07, 0.1]].map(([part, wide, down]) => { const name = `${part}_${s}`, [x, y, z] = r.at(name); return [r.attach(kit.bevelBox(wide as number, 0.14, wide as number).translate(x, y - (down as number), z), name), "figur"] as SkinnedPart; })) : [];
  const root = r.build([[r.attach(kit.bevelBox(0.2, 0.2, 0.2), "hips"), "figur"], ...arms]);
  const clips = [
    kit.clip(r, { name: "idle", seconds: 2, pose: (p) => p.turn("chest", 2) }),
    kit.clip(r, { name: "walk", seconds: 0.72, fps: 50, extras: { stride: 1.15, steps: [{ t: 0, foot: "l" }, { t: 0.36, foot: "r" }] }, pose: (p, _, ph) => kit.walk(p, ph, { seconds: 0.72, stride: 1.15, heel: 0.045, ball: 0.062, ballHeight: 0.018, drop: 0.045, shift: -0.02 }) }),
    kit.clip(r, { name: "reach", seconds: 0.7, extras: { hold: [0.28, 0.42] }, pose: (p, t) => p.turn("upperarm_r", -60 * kit.keyed(t, [[0, 0], [0.3, 1], [0.42, 1], [0.7, 0]])) }),
  ];
  return { root, clips };
}
export function figure(change?: object, options?: { plant?: boolean }) {
  const { root, clips } = body(), rig = createCharacterRig(root, clips, spec(change), options);
  rig.play("idle", { fade: 0 });
  rig.update(0);
  return { root, rig };
}
