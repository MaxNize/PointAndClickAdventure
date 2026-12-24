// Kette mit Lasthaken: 15 Glieder und der Haken, je mit einem Kugelgelenk am Nachbarn. Als Mehrkörper gerechnet, denn darin
// dehnen sich die Gelenke nicht, auch nicht unter dem schweren Haken. In den Achsen des Assets.
import { Quaternion, Vector3 } from "three/webgpu";
import type { V3 } from "../effects/ballistics.ts";
import { CHAIN, EYE_Y } from "../../../assets-src/kette/layout.ts";
import { createBody, createWorld, type Rapier } from "./rapier.ts";
import type { Pose } from "./messages.ts";

const STEP = 1 / 120, LINK_KG = 0.35, HOOK_KG = 4;
/** Widerstand je Sekunde gegen das Schwingen und gegen das Drehen der Glieder */
const AIR = 0.4, SWIRL = 1.2;
/** Unter dieser Geschwindigkeit (m/s) gilt der Haken als ruhig. */
const STILL = 0.005;

export type Chain = {
  readonly links: readonly Pose[];
  readonly hook: Pose;
  /** Stoß am Haken in m/s, `rattle` schüttelt dazu die Glieder */
  push(v: V3, rattle?: number): void;
  update(dt: number): boolean;
  dispose(): void;
};

export function createChain(R: Rapier, places: readonly Pose[], hookAt: Pose): Chain {
  const world = createWorld(R, STEP, 4), links = places.map((l) => ({ ...l })), hook = { ...hookAt };
  const top = world.createRigidBody(R.RigidBodyDesc.fixed().setTranslation(0, EYE_Y, 0));
  const local = ({ p, q }: Pose, y: number) => { const v = new Vector3(-p[0], y - p[1], -p[2]).applyQuaternion(new Quaternion(...q).invert()); return { x: v.x, y: v.y, z: v.z }; };
  // Trägheit eines Glieds als Stab. Etwas mehr als echt, das hält die Gelenke ruhig.
  const bodies = [...links, hook].map((pose, i) => {
    const last = i === links.length, m = last ? HOOK_KG : LINK_KG, r = last ? 0.12 : CHAIN.length / 2, body = createBody(R, world, pose, { angular: 0 });
    body.setAdditionalMassProperties(m, { x: 0, y: last ? -0.18 : 0, z: 0 }, { x: m * r * r * 0.5, y: m * r * r * 0.25, z: m * r * r * 0.5 }, { x: 0, y: 0, z: 0, w: 1 }, true);
    return body;
  });
  bodies.forEach((body, i) => {
    const y = EYE_Y - CHAIN.pitch * i, pose = i < links.length ? links[i]! : hook;
    world.createMultibodyJoint(R.JointData.spherical(i ? local(links[i - 1]!, y) : { x: 0, y: 0, z: 0 }, local(pose, y)), i ? bodies[i - 1]! : top, body, true);
  });
  /**
   * Mehrkörper kennen weder Stöße noch Dämpfung am Körper, nur Kräfte. Ein Stoß wirkt deshalb als Beschleunigung über
   * wenige Schritte, der Widerstand der Luft und der Glieder kommt in jedem Schritt dazu.
   */
  const HITS = 4, hit = bodies.map((): V3 => [0, 0, 0]), twist = bodies.map(() => 0);
  let moving = false, calm = 0, behind = 0, hits = 0;
  const step = () => {
    bodies.forEach((b, i) => {
      const last = i === links.length, m = last ? HOOK_KG : LINK_KG, r = last ? 0.12 : CHAIN.length / 2, v = b.linvel(), w = b.angvel(), [x, y, z] = hits > 0 ? hit[i]! : [0, 0, 0], drag = m * r * r * SWIRL;
      b.resetForces(true);
      b.resetTorques(true);
      b.addForce({ x: m * (x - AIR * v.x), y: m * (y - AIR * v.y), z: m * (z - AIR * v.z) }, true);
      b.addTorque({ x: -drag * w.x, y: -drag * w.y + (hits > 0 ? twist[i]! : 0), z: -drag * w.z }, true);
    });
    if (hits > 0) hits--;
    world.step();
  };
  return {
    links, hook,
    push(v, rattle = 0) {
      const k = 1 / (HITS * STEP);
      bodies.forEach((_, i) => {
        const a = i * 2.4, last = i === links.length;
        hit[i] = last ? [v[0] * k, v[1] * k, v[2] * k] : [Math.cos(a) * rattle * k, 0, Math.sin(a) * rattle * k];
        twist[i] = last ? 0 : ((i % 3) - 1) * rattle * k * LINK_KG * 0.012;
      });
      moving = true;
      calm = 0;
      hits = HITS;
    },
    update(dt) {
      if (!moving) return false;
      behind = Math.min(behind + dt, STEP * 8);
      while (behind >= STEP) { behind -= STEP; step(); }
      bodies.forEach((b, i) => { const out = i < links.length ? links[i]! : hook, p = b.translation(), q = b.rotation(); out.p = [p.x, p.y, p.z]; out.q = [q.x, q.y, q.z, q.w]; });
      const v = bodies.at(-1)!.linvel();
      calm = Math.hypot(v.x, v.y, v.z) < STILL ? calm + dt : 0;
      if (calm > 1.5) moving = false;
      return true;
    },
    dispose: () => world.free(),
  };
}
