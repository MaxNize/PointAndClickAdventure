// Cura am Steuer und Vita hinter ihr, solange das Gefährt läuft. Es sind Abzüge der echten Figuren mit deren Material, also
// ohne neue Programme. Jedes Bild übernehmen sie die Ruhebewegung ihres Vorbilds und beugen sich dann in den Sitz.
import { MathUtils, type Object3D } from "three/webgpu";
import { clone } from "three/addons/utils/SkeletonUtils.js";

const BODY = /^(root|hips|spine|chest|neck|head|jaw|hair|shoulder|upperarm|forearm|hand|thumb|finger|index|thigh|shin|foot|toe)/;
/** Beugung in Grad. `reach`: Oberarme nach vorn, ans Steuer oder in den Schoß */
const bend = (reach: number): Record<string, number> => Object.fromEntries(["l", "r"].flatMap((s) => [[`thigh_${s}`, -84], [`shin_${s}`, 82], [`upperarm_${s}`, -reach], [`forearm_${s}`, -28]]));
/** Unterschenkel und Füße reichten durch den Boden bis unter den Rumpf. Durchs Fenster sieht man sie nie, deshalb schrumpfen sie ins Knie. */
const LOWER_LEG = /^shin_/, GONE = 0.02;
const HEAD = { rate: 0.9, nod: 1.6 };

export type Seated = { root: Object3D; update(time: number): void };

/** `seat`: Knoten des Sitzes, vorn ist +z */
export function seat(source: Object3D, seat: Object3D, reach: number): Seated {
  const root = clone(source), own: Object3D[] = [], from: Object3D[] = [], angles = bend(reach);
  root.traverse((o) => { own.push(o); o.frustumCulled = false; });
  source.traverse((o) => { from.push(o); });
  // `clone` schreibt die Angaben je Netz als JSON ab. Aus der Farbe der Seele wird dabei eine Zahl, und die Gesichter leuchten hellblau.
  own.forEach((o, i) => { o.userData = from[i]!.userData; });
  root.position.set(0, 0, 0); root.rotation.set(0, 0, 0); root.visible = true;
  const bones = own.map((o, i) => [o, from[i]!] as const).filter(([o]) => (o as { isBone?: boolean }).isBone), hips = bones.find(([o]) => o.name === "hips")?.[0];
  seat.add(root);
  return {
    root,
    update(time) {
      for (const [bone, model] of bones) {
        bone.position.copy(model.position); bone.quaternion.copy(model.quaternion);
        const angle = angles[bone.name];
        if (angle !== undefined) bone.rotateX(angle * MathUtils.DEG2RAD);
        // Rock und Umhang hingen durch den Boden: im Sitzen auf den Schoß gerafft
        if (!BODY.test(bone.name)) bone.scale.setScalar(0.12);
        if (LOWER_LEG.test(bone.name)) bone.scale.setScalar(GONE);
        if (bone.name === "head") bone.rotateX(HEAD.nod * MathUtils.DEG2RAD * Math.sin(time * HEAD.rate * 2 * Math.PI + reach));
      }
      if (hips) root.position.y = 0.1 - hips.position.y;
    },
  };
}
