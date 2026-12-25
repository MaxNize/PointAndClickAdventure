// Box der Mutter: Cura hält sie von Anfang an vor sich, gibt sie Vita von Hand zu Hand, und Vita steckt sie ein. Die Arme beugen
// sich zusätzlich zur Bewegung der Figur, Clips dafür gibt es nicht.
import { BoxGeometry, MathUtils, Quaternion, Vector3, type Mesh, type Object3D } from "three/webgpu";
import type { StageRoom } from "../../world/stage.ts";
import { box, dress, join } from "../forecourt/shapes.ts";

/** Dunkles Holz mit goldener Naht, dieselbe Linie wie unter dem Zitat */
export const boxShape = () => join([
  box([0.21, 0.09, 0.14], [0, 0.045, 0], "#2b1f24"), box([0.222, 0.042, 0.152], [0, 0.119, 0], "#3d2a30"),
  dress(new BoxGeometry(0.226, 0.009, 0.156).translate(0, 0.095, 0), "#ffcf6b", 0, 2.4), box([0.034, 0.042, 0.01], [0, 0.094, 0.078], "#ffcf6b", 1.7),
]);

/** Beugung in Grad: Oberarm nach vorn, Unterarm hoch */
const HOLD = { upperarm: -6, forearm: -52 };
const AXIS = new Vector3(1, 0, 0);

/** Hält beide Arme einer Figur ruhig vor dem Körper, auch wenn sie spricht: `still` ist ihre Haltung beim Laden. Der Mixer schreibt Knochen nur, wenn sich ihr Wert ändert, deshalb merkt sich `set` den Stand davor. */
export function createArms(root: Object3D) {
  const bones = (["l", "r"] as const).flatMap((s) => (["upperarm", "forearm"] as const).flatMap((part) => { const bone = root.getObjectByName(`${part}_${s}`); return bone ? [{ bone, part, base: new Quaternion(), still: bone.quaternion.clone(), shown: new Quaternion(9, 9, 9, 9) }] : []; }));
  const hands = ["hand_l", "hand_r"].flatMap((n) => root.getObjectByName(n) ?? []), turn = new Quaternion(), held = new Quaternion(), at = new Vector3();
  return {
    set(share: number) {
      for (const b of bones) {
        if (!b.bone.quaternion.equals(b.shown)) b.base.copy(b.bone.quaternion);
        b.bone.quaternion.copy(b.base).slerp(held.copy(b.still).multiply(turn.setFromAxisAngle(AXIS, HOLD[b.part] * MathUtils.DEG2RAD)), share);
        b.shown.copy(b.bone.quaternion);
      }
      root.updateMatrixWorld(true);
    },
    /** Mitte zwischen den Händen, etwas vor dem Körper */
    between(out: Vector3) {
      out.set(0, 0, 0);
      for (const h of hands) out.add(h.getWorldPosition(at));
      return out.divideScalar(Math.max(1, hands.length)).add(at.set(Math.sin(root.rotation.y) * 0.07, -0.05, Math.cos(root.rotation.y) * 0.07));
    },
  };
}

type Hands = ReturnType<typeof createArms>;
/** Übergabe und Einstecken (s) */
const GIVE = 1.7, STOW = 0.8;
export type Holder = "mother" | "vita" | "none";

export function createGift(room: Pick<StageRoom, "group">, mesh: Mesh, mother: Object3D, { root: vita, arms: hers }: { root: Object3D; arms: Hands }) {
  const arms: Record<"mother" | "vita", Hands> = { mother: createArms(mother), vita: hers }, a = new Vector3(), b = new Vector3();
  /** 0: bei der Mutter, 1: bei Vita. `stowed` 1: eingesteckt */
  let given = 0, stowed = 0;
  const { smootherstep } = MathUtils;
  return {
    /** `snap`: ohne Übergang */
    update(dt: number, holder: Holder, snap: boolean) {
      const step = (now: number, on: boolean, sec: number) => MathUtils.clamp(snap ? Number(on) : now + (on ? dt : -dt) / sec, 0, 1);
      given = step(given, holder !== "mother", GIVE);
      stowed = step(stowed, holder === "none", STOW);
      const lift = 1 - smootherstep(stowed, 0.3, 1);
      arms.mother.set(1 - smootherstep(given, 0.6, 1));
      arms.vita.set(smootherstep(given, 0, 0.55) * lift);
      const k = smootherstep(given, 0.25, 0.85);
      mesh.visible = stowed < 1;
      mesh.position.copy(arms.mother.between(a)).lerp(arms.vita.between(b), k);
      mesh.position.y += 0.05 * Math.sin(Math.PI * k) - 0.16 * smootherstep(stowed, 0, 1);
      mesh.rotation.y = MathUtils.lerp(mother.rotation.y, vita.rotation.y + Math.PI * 2 * Number(vita.rotation.y < 0), k);
      mesh.scale.setScalar(Math.max(1e-3, 1 - smootherstep(stowed, 0.25, 1)));
      room.group.worldToLocal(mesh.position);
    },
  };
}
