// Hubert und sein Besen: Beide Fäuste bleiben am Stiel, die Borsten am Boden, der Schlüsselbund schwingt nach.
import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { Vector3, type Object3D } from "three";
import { createCharacterRig, figureSchema } from "../../src/world/characterRig.ts";
import { indexNodes } from "../../src/world/assets.ts";
import { createFigure } from "../../src/world/figures.ts";
import { createFollow } from "../../src/world/follow.ts";
import { createKit } from "../kit/index.ts";
import { onStick, REST, STICK } from "./broom.ts";
import { clips } from "./clips.ts";
import { skeleton } from "./index.ts";
import { PALM } from "./limbs.ts";

const { kit } = createKit("hubert"), spec = figureSchema.parse(JSON.parse(fs.readFileSync(new URL("../../world3d/figuren/hubert.json", import.meta.url), "utf8")));
const list = clips(kit, skeleton(kit)), palm = new Vector3(...PALM), joint = new Vector3(...skeleton(kit).at("prop_l"));

/** Figur ohne Netz: Skelett, Clips und Schwungketten wie im Spiel. */
function figure(springs = true) {
  const rig = skeleton(kit), root = rig.build([[rig.attach(kit.bevelBox(0.1, 0.1, 0.1), "root"), "figur"]]), model = createCharacterRig(root, list, springs ? spec : { ...spec, chains: [] });
  const bone = (name: string): Object3D => model.bones.get(name)!, world = (name: string, at: Vector3) => { root.updateMatrixWorld(true); return bone(name).localToWorld(at.clone()); };
  /** Punkt des Besens in der Welt: `s` Meter über den Borsten. */
  const stick = (s: number) => world("prop_l", onStick(REST, s).sub(joint));
  return { root, model, bone, world, stick };
}
/** Abstand der Faustmitte vom Stiel in Metern. */
function gap(f: ReturnType<typeof figure>, side: "l" | "r"): number {
  const a = f.stick(0), dir = f.stick(STICK.length).sub(a).normalize(), p = f.world(`hand_${side}`, palm).sub(a), along = p.dot(dir);
  return along < 0 || along > STICK.length ? Infinity : p.addScaledVector(dir, -along).length();
}
const FPS = 60, both: Record<string, [number, number]> = { fegen: [0.31, 1.99], "fegen-ruhig": [0, 2.4] };

for (const clip of list) test(`FA-E-35: ${clip.name}: Fäuste am Stiel, Borsten am Boden`, () => {
  const f = figure(false), walk = clip.name === "walk";
  f.model.play(clip.name, { fade: 0 });
  if (walk) f.model.setSpeed((clip.userData.stride as number) / clip.duration);
  let left = 0, right = 0, low = 1, high = -1, wrist = 0;
  for (let i = 0; i <= clip.duration * FPS; i++) {
    f.model.update(i ? 1 / FPS : 0);
    left = Math.max(left, gap(f, "l"));
    const [from, to] = both[clip.name] ?? [1, 0], t = i / FPS;
    if (t >= from && t <= to) right = Math.max(right, gap(f, "r"));
    const y = f.stick(0).y;
    low = Math.min(low, y); high = Math.max(high, y);
    const hand = f.world("hand_l", new Vector3()), elbow = f.world("forearm_l", new Vector3()), knuckles = f.world("hand_l", new Vector3(0, -1, 0)).sub(hand);
    wrist = Math.max(wrist, (knuckles.angleTo(hand.sub(elbow)) * 180) / Math.PI);
  }
  if (process.env.ZAHLEN) console.log(clip.name, { left: left.toFixed(4), right: right.toFixed(4), low: low.toFixed(4), high: high.toFixed(4), wrist: wrist.toFixed(0) });
  assert.ok(left < 0.004, `linke Faust ${(left * 1000).toFixed(0)} mm neben dem Stiel`);
  assert.ok(right < 0.004, `rechte Faust ${(right * 1000).toFixed(0)} mm neben dem Stiel`);
  assert.ok(low > -0.018 && high < 0.003, `Borstenmitte zwischen ${(low * 1000).toFixed(0)} und ${(high * 1000).toFixed(0)} mm`);
  assert.ok(wrist < 55, `Handgelenk um ${wrist.toFixed(0)} Grad geknickt`);
});

test("FA-E-35: Borsten biegen sich beim Fegen und bleiben am Boden", () => {
  const f = figure();
  f.model.play("fegen-ruhig", { fade: 0 });
  let bend = 0, off = 0;
  for (let i = 0; i < 4.8 * FPS; i++) {
    f.model.update(1 / FPS);
    if (i < FPS) continue;
    let low = 1;
    for (const n of [0, 1, 2, 3]) {
      const end = f.bone(`bristle_${n}_1`), tip = new Vector3(...(end.userData.tip as [number, number, number])), straight = f.world("prop_l", tip.clone().add(end.position).add(f.bone(`bristle_${n}_0`).position)), now = f.world(`bristle_${n}_1`, tip);
      bend = Math.max(bend, straight.distanceTo(now)); low = Math.min(low, now.y);
    }
    off = Math.max(off, low);
  }
  if (process.env.ZAHLEN) console.log("Borsten", { bend, off });
  // Die Kette endet 12 mm über dem Boden, so lang ragen die Borsten darüber hinaus
  assert.ok(off < 0.017, `Borsten heben sich ${((off - 0.012) * 1000).toFixed(0)} mm vom Boden`);
  // Der Druck am Boden allein biegt sie um 15 mm, der Rest kommt aus dem Schwung
  assert.ok(bend > 0.025, `Borsten biegen sich nur ${(bend * 1000).toFixed(0)} mm`);
});

test("FA-E-35: Schlüsselbund schwingt im Gehen nach und kommt zur Ruhe", () => {
  const f = figure(), swing = () => { const top = f.world("keys_0_0", new Vector3()), low = f.world("keys_0_2", new Vector3(...(f.bone("keys_0_2").userData.tip as [number, number, number]))); return (Math.atan2(Math.hypot(low.x - top.x, low.z - top.z), top.y - low.y) * 180) / Math.PI; };
  let most = 0, rest = 0;
  f.model.play("walk", { fade: 0 });
  for (let i = 0; i < 3 * FPS; i++) { f.model.update(1 / FPS); if (i > FPS) most = Math.max(most, swing()); }
  f.model.play("idle");
  for (let i = 0; i < 6 * FPS; i++) { f.model.update(1 / FPS); if (i > 5 * FPS) rest = Math.max(rest, swing()); }
  if (process.env.ZAHLEN) console.log("Schlüssel", { most, rest });
  assert.ok(most > 8 && most < 60, `Ausschlag ${most.toFixed(0)} Grad`);
  assert.ok(rest < 8, `nach 5 s noch ${rest.toFixed(0)} Grad`);
});

test("FA-E-35: schwerer Gang im Raum: Losgehen, Ecke, Halt, kein Fuß rutscht, Borsten bleiben unten", () => {
  const rig = skeleton(kit), root = rig.build([[rig.attach(kit.bevelBox(0.1, 0.1, 0.1), "root"), "figur"]]), model = createFigure("hubert", { asset: { root, clips: list, node: indexNodes(root) } as never, spec }), follow = createFollow(), bones = new Map<string, Object3D>(), goal = new Vector3(), SPEED = 1.1;
  model.root.traverse((o) => { if ((o as { isBone?: boolean }).isBone) bones.set(o.name, o); });
  const soles = ["l", "r"].flatMap((s) => { const f = bones.get(`foot_${s}`)!, h = f.getWorldPosition(new Vector3()).y, toe = bones.get(`toe_${s}`)!.position.z; return [-0.75, 1].map((k) => ({ f, at: new Vector3(0, -h, k * toe), from: undefined as Vector3 | undefined })); });
  let slip = 0, high = -1, yaw = 0;
  const frame = () => {
    follow.goTo(goal, yaw); follow.update(1 / FPS);
    model.root.position.copy(follow.position); model.root.rotation.y = follow.yaw; model.update(1 / FPS, { speed: follow.speed, turnLeft: follow.turnLeft });
    for (const s of soles) { const p = s.f.localToWorld(s.at.clone()); if (p.y > 0.006) { s.from = undefined; continue; } s.from ??= p; slip = Math.max(slip, Math.hypot(p.x - s.from.x, p.z - s.from.z)); }
    high = Math.max(high, bones.get("prop_l")!.localToWorld(onStick(REST, 0).sub(joint)).y);
  };
  follow.goTo(goal, 0, { snap: true });
  for (let i = 0; i < 30; i++) frame();
  model.setActivity("walk");
  for (const [x, z] of [[0, 3], [2, 3]]) { const end = new Vector3(x, 0, z); while (goal.distanceTo(end) > 1e-6) { const d = end.clone().sub(goal); yaw = Math.atan2(d.x, d.z); goal.addScaledVector(d.normalize(), Math.min(SPEED / FPS, goal.distanceTo(end))); frame(); } }
  model.setActivity("idle");
  for (let i = 0; i < 90; i++) frame();
  if (process.env.ZAHLEN) console.log("Gang im Raum", { slip, high });
  assert.ok(slip < 0.015, `rutscht ${(slip * 1000).toFixed(0)} mm`);
  assert.ok(high < 0.02, `Besen hebt sich ${(high * 1000).toFixed(0)} mm`);
});
