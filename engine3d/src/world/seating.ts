// Hält fest, worauf eine Figur sitzt, und führt Haltung und Stoff an den richtigen Stellen des Bildes aus (characterRig.ts).
import type { AnimationClip, Object3D, Vector3 } from "three";
import { createRestCloth, startsOf } from "./restCloth.ts";
import { createRestPose, measureUpright, SEATED_LOOK, type Posture, type Rest } from "./restPose.ts";
import type { Springs } from "./springs.ts";

export type Look = { /** Grenzen in Grad */ yaw: number; pitch: number; /** Anteil je Gelenk */ share: Readonly<Record<string, number>>; /** So weit sitzt der Körper schräg, Grad */ aside: number };
export type Seating = {
  set(rest?: Rest, posture?: Posture): void;
  /** Nach dem Clip: Becken und Beine. `false`, wenn sie steht */ lower(): boolean;
  /** Nach dem Blick: Arme und Stoff */ upper(dt: number): void;
  /** Das nächste Bild kommt ohne Übergang */ settle(): void;
  /** Im Sitzen gelten andere Grenzen für den Blick */ readonly look: Look | undefined;
  /** So viel tiefer als im Stehen ist der Kopf (m), im Stehen 0 */ readonly drop: number;
};

export function createSeating(root: Object3D, bone: (name: string) => Object3D, chains: readonly { name: string; bones: Object3D[]; tip: Vector3 }[], springs: Springs, idle?: AnimationClip): Seating {
  let now: { rest: Rest; posture?: Posture } | undefined, made: { pose: ReturnType<typeof createRestPose>; cloth: ReturnType<typeof createRestCloth> } | undefined;
  let drop = 0, fresh = true;
  // Jetzt, denn beim ersten Sitzen kann sie mitten im Schritt sein
  const upright = measureUpright(root, bone), starts = startsOf(bone("hips"), chains);
  return {
    get drop() { return drop; },
    set(rest, posture) {
      // Das Netz erst beim ersten Sitzen gemessen: Wer nie sitzt, bezahlt nichts
      if (rest && !made) { const pose = createRestPose(root, bone, upright, idle); made = { pose, cloth: createRestCloth(root, bone, chains, starts, pose.measures) }; }
      if (!rest) springs.support();
      now = rest && { rest, posture };
      drop = rest ? made!.pose.drop(rest) : 0;
    },
    lower() { if (!now) return false; made!.pose.lower(now.rest, now.posture); return true; },
    settle() { fresh = true; },
    upper(dt) { if (!now) return; made!.pose.upper(now.rest, now.posture, fresh ? undefined : dt); fresh = false; springs.support(made!.cloth(now.rest)); },
    get look() { return now && { ...SEATED_LOOK, aside: now.rest.turn ?? 0 }; },
  };
}
