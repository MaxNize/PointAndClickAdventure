// Gemeinsames für alles, was Rapier rechnet: nachladen, Welt anlegen, Platten und Körper.
import type * as RAPIER from "@dimforge/rapier3d-compat";
import type { RigidBody, World } from "@dimforge/rapier3d-compat";
import { Quaternion, Vector3 } from "three/webgpu";
import type { V3 } from "../effects/ballistics.ts";
import type { Pose } from "./messages.ts";

export type Rapier = typeof RAPIER;

let loading: Promise<Rapier> | undefined;
/** Lädt Rapier (2 MB) einmal. */
export const loadRapier = (): Promise<Rapier> => (loading ??= import("@dimforge/rapier3d-compat").then(async (R) => { await R.init(); return R; }));

/** Rapier rechnet mit meterhohen Körpern. `lengthUnit` passt Toleranzen und Einschlafen an Teile von wenigen Zentimetern an. */
export function createWorld(R: Rapier, step: number, iterations: number): World {
  const world = new R.World({ x: 0, y: -9.81, z: 0 });
  world.timestep = step;
  world.lengthUnit = 0.05;
  world.numSolverIterations = iterations;
  return world;
}

const UP = new Vector3(0, 1, 0), normal = new Vector3(), turn = new Quaternion();
/** Dicke Platte durch `at`, `n` zeigt in den Raum, `half` sind ihre halben Kanten. */
export function plate(R: Rapier, world: World, body: RigidBody, at: V3, n: readonly [number, number, number], half: readonly [number, number], friction: number): void {
  const thick = 0.1;
  turn.setFromUnitVectors(UP, normal.set(...n).normalize());
  world.createCollider(R.ColliderDesc.cuboid(half[0], thick, half[1]).setTranslation(at[0] - normal.x * thick, at[1] - normal.y * thick, at[2] - normal.z * thick).setRotation({ x: turn.x, y: turn.y, z: turn.z, w: turn.w }).setFriction(friction), body);
}

export function createBody(R: Rapier, world: World, { p, q }: Pose, damping: { angular: number }): RigidBody {
  return world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(...p).setRotation({ x: q[0], y: q[1], z: q[2], w: q[3] }).setAngularDamping(damping.angular).setCcdEnabled(true));
}
