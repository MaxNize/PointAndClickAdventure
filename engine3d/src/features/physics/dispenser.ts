// Zahnrad-Spender in Rapier: die Schüttung in der Glaskugel und das Rad, das unten in die Schale rollt. Alles in den Achsen
// des Assets, Maße aus assets-src/spender/layout.ts. Zum Rühren dreht sich der Boden der Kugel mit dem Teller, zwei Finger
// darauf nehmen die Räder mit. Räder von 12 cm brauchen feine Schritte, sonst sinken sie ineinander (wie in settle.ts).
import type { RigidBody } from "@dimforge/rapier3d-compat";
import { BOWL, CHUTE, GLOBE, LOOSE } from "../../../assets-src/spender/layout.ts";
import { createBody, createWorld, plate, type Rapier } from "./rapier.ts";
import type { Pose } from "./messages.ts";

const PLATES = 160, STEP = 1 / 120;
/** So weit stehen die Finger über dem Boden. */
const FINGER = 0.05;
/** Neigung, mit der das Rad über die Kante der Rutsche kommt */
const TIP = 0.6;
/** So lange darf das Rad in der Schale klappern. */
const SLIDE = 1.3;
/** Ruhig unter dieser Geschwindigkeit, m/s */
const STILL = 0.004;
/** Nach dem Auslösen höchstens so lange rechnen, dann ist Ruhe, auch wenn noch ein Rad wippt. */
const LONGEST = 7;

export type Dispenser = {
  /** Räder der Kugel in der Reihenfolge der Eingabe. Ein ausgegebenes hat `scale` 0. */
  readonly gears: readonly Pose[];
  /** Das Rad in der Schale */
  readonly tray: Pose;
  /** Dreht den Teller um `angle` Bogenmaß weiter, von oben gegen den Uhrzeigersinn positiv. */
  turn(angle: number): void;
  /** Das unterste Rad am Loch fällt durch den Boden. */
  release(): void;
  /** Ein neues Rad rutscht in die Schale. */
  deliver(): void;
  /** Kurzer Schlag gegen das Gehäuse, `speed` in m/s */
  jolt(speed: number): void;
  /** `false`, sobald alles ruht. Dann kostet es nichts. */
  update(dt: number): boolean;
  dispose(): void;
};

export function createDispenser(R: Rapier, heap: readonly Pose[], rest: Pose): Dispenser {
  const world = createWorld(R, STEP, 6), [cx, cy, cz] = GLOBE.center, fixed = world.createRigidBody(R.RigidBodyDesc.fixed());
  const limit = GLOBE.inner - 0.003;
  // Glas als viele dicke Platten, die die Kugel von außen berühren
  for (let i = 0; i < PLATES; i++) {
    const y = 1 - (2 * (i + 0.5)) / PLATES, r = Math.sqrt(1 - y * y), a = i * 2.399963, n = [-Math.cos(a) * r, -y, -Math.sin(a) * r] as const;
    if (y * limit >= GLOBE.floor - 0.03) plate(R, world, fixed, [cx - n[0] * limit, cy - n[1] * limit, cz - n[2] * limit], n, [0.045, 0.045], 0.2);
  }
  world.createCollider(R.ColliderDesc.cylinder(0.3, GLOBE.rod + 0.001).setTranslation(cx, cy, cz), fixed);
  const disc = world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(cx, cy + GLOBE.floor, cz));
  world.createCollider(R.ColliderDesc.cylinder(0.05, 0.3).setTranslation(0, -0.05, 0).setFriction(0.9), disc);
  for (const s of [-1, 1]) world.createCollider(R.ColliderDesc.capsule(0.05, 0.008).setRotation({ x: 0, y: 0, z: Math.SQRT1_2, w: Math.SQRT1_2 }).setTranslation(s * 0.075, FINGER * 0.5, 0), disc);

  // Schale: Boden, Rückwand, Seiten, zwei Schrägen und die Vorderwand. Hinten ragt das Ende der Rutsche hinein.
  const { half, y, z } = BOWL, deep = z[1] - z[0];
  plate(R, world, fixed, [0, y, (z[0] + z[1]) / 2], [0, 1, 0], [0.2, 0.2], 0.35);
  plate(R, world, fixed, [0, y, z[1] - 0.007], [0, 0, -1], [0.2, 0.15], 0.25);
  for (const s of [-1, 1]) {
    plate(R, world, fixed, [s * (half - 0.007), y, z[0]], [-s, 0, 0], [0.15, 0.2], 0.25);
    plate(R, world, fixed, [s * half * 0.86, y, z[0] + deep * 0.7], [-s * 0.82, 0, -0.57], [0.1, 0.15], 0.25);
  }
  const out = CHUTE[5]!, low = (y + out[1]) / 2 - 0.006;
  world.createCollider(R.ColliderDesc.cuboid(half, low - y, 0.05).setTranslation(0, low, out[2] - 0.05).setFriction(0.05), fixed);

  const wheel = (g: Pose) => {
    const body = createBody(R, world, g, { angular: 0.4 });
    // Zylinder stehen in Rapier auf Y, das Rad dreht um Z.
    world.createCollider(R.ColliderDesc.cylinder((LOOSE.width * g.scale) / 2 + 0.0006, LOOSE.outer * g.scale + 0.0004).setRotation({ x: Math.SQRT1_2, y: 0, z: 0, w: Math.SQRT1_2 }).setFriction(0.32).setRestitution(0.12).setMass(0.3), body);
    body.sleep();
    return body;
  };
  const gears = heap.map((g) => ({ ...g })), bodies: (RigidBody | undefined)[] = heap.map(wheel);
  const tray: Pose = { ...rest }, inBowl = wheel(tray);
  // In der Schale liegt es verkeilt und zitterte. Es ist nur beweglich, während es hineinrutscht.
  inBowl.setBodyType(R.RigidBodyType.Fixed, false);
  let angle = 0, spun = 0, left = 0, behind = 0, sliding = 0, calm = 0;
  const falling = new Set<number>();
  const wake = () => { left = LONGEST; for (const b of bodies) b?.wakeUp(); };
  world.step(); // der erste Schritt baut die Suchbäume, das kostet einmal viel
  const read = (body: RigidBody, out: Pose) => { const p = body.translation(), q = body.rotation(); out.p = [p.x, p.y, p.z]; out.q = [q.x, q.y, q.z, q.w]; };

  return {
    gears, tray,
    turn(by) {
      if (by === 0) return;
      angle += by;
      if (left <= 0) wake(); else left = LONGEST;
    },
    release() {
      // Am Loch links unten, wo die leere Tasche steht. Es fällt durch den Teller und ist darunter verschwunden.
      let best = -1, least = Infinity;
      bodies.forEach((b, i) => {
        if (!b || falling.has(i)) return;
        const p = b.translation(), far = Math.hypot(p.x - (cx - 0.11), (p.y - (cy + GLOBE.floor)) * 1.5, p.z - cz);
        if (far < least) [best, least] = [i, far];
      });
      if (best < 0) return;
      falling.add(best);
      const body = bodies[best]!;
      for (let k = 0; k < body.numColliders(); k++) body.collider(k).setCollisionGroups(0);
      wake();
    },
    deliver() {
      inBowl.setBodyType(R.RigidBodyType.Dynamic, true);
      inBowl.setLinearDamping(1.2);
      inBowl.setAngularDamping(2.5);
      sliding = SLIDE;
      // Hinter der Klappe liegt es fast flach und kippt mit der Nase voran über die Kante, Achse Z nach oben und vorn.
      const tilt = (-Math.PI / 2 + TIP) / 2;
      inBowl.setTranslation({ x: out[0] - 0.02, y: out[1] + 0.045, z: out[2] - 0.035 }, true);
      inBowl.setRotation({ x: Math.sin(tilt), y: 0, z: 0, w: Math.cos(tilt) }, true);
      inBowl.setLinvel({ x: 0.1, y: -0.05, z: 0.5 }, true);
      inBowl.setAngvel({ x: 3, y: 0, z: 2 }, true);
      left = LONGEST;
    },
    jolt(speed) {
      wake();
      bodies.forEach((b, i) => { const a = i * 2.4, v = b?.linvel(); if (v) b!.setLinvel({ x: v.x + Math.cos(a) * speed * 0.35, y: v.y + speed * (0.6 + 0.4 * Math.sin(i * 7.7)), z: v.z + Math.sin(a) * speed * 0.35 }, true); });
    },
    update(dt) {
      if (left <= 0) return false;
      left -= dt;
      if (sliding > 0 && (sliding -= dt) <= 0) inBowl.setBodyType(R.RigidBodyType.Fixed, false);
      behind = Math.min(behind + dt, STEP * 12);
      while (behind >= STEP) {
        behind -= STEP;
        // Höchstens 6 rad/s. Steht der Teller, bleibt er unberührt, sonst schliefe nichts ein.
        const by = Math.max(-6 * STEP, Math.min(6 * STEP, angle - spun));
        if (Math.abs(by) > 1e-6) {
          spun += by;
          disc.setNextKinematicRotation({ x: 0, y: Math.sin(spun / 2), z: 0, w: Math.cos(spun / 2) });
        }
        world.step();
      }
      let fastest = 0;
      bodies.forEach((b, i) => {
        if (!b) return;
        const v = b.linvel();
        fastest = Math.max(fastest, Math.hypot(v.x, v.y, v.z));
        read(b, gears[i]!);
        if (!falling.has(i) || gears[i]!.p[1] > cy + GLOBE.floor - 0.09) return;
        gears[i]!.scale = 0;
        world.removeRigidBody(b);
        bodies[i] = undefined;
        falling.delete(i);
      });
      read(inBowl, tray);
      // Eng gepackte Räder kriechen ewig um Hundertstelmillimeter. Darunter gilt es als Ruhe.
      calm = fastest < STILL ? calm + dt : 0;
      if (calm > 0.4 && sliding <= 0) { left = 0; for (const b of bodies) b?.sleep(); }
      return true;
    },
    dispose: () => world.free(),
  };
}
