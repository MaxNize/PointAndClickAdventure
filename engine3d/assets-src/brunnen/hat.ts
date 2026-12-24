// Partyhut fürs Finale: violetter Spitzhut mit Goldstreifen, Pompon und Gummiband. Er fällt dem Putto auf die Locken
// (Clip `aufsetzen`), staucht sich und sitzt danach schief.
import { AnimationClip, Euler, Group, Matrix4, Quaternion, QuaternionKeyframeTrack, Vector3, VectorKeyframeTrack } from "three";
import type { Kit } from "../kit/index.ts";
import type { Placement, V3 } from "../kit/solid.ts";
import { toMatrix } from "../kit/solid.ts";
import { HEAD } from "./puttoHead.ts";

/** Lage im Kopf: Rand auf den Locken, nach hinten rechts gerutscht. */
const SEAT: Placement = { at: [-0.012, 0.071, -0.008], rotate: [-7, 0, 9] };
const RIM = 0.076, TOP = 0.285;
const at = (y: number) => RIM - (RIM - 0.004) * (y / TOP);

export function partyHat(kit: Kit, spot: Placement): Group {
  const cone = kit.lathe([[0, 0.012], [RIM - 0.004, 0], [RIM, 0.0015], [at(TOP * 0.5), TOP * 0.5], [0.004, TOP], [0, TOP]], { segments: 28, bevel: 0 });
  const bands = [0.03, 0.115, 0.195].map((y, i) => {
    const h = 0.0085 - i * 0.0014, band = kit.lathe([[at(y - h) - 0.001, y - h], [at(y) + 0.0034, y], [at(y + h) - 0.001, y + h]], { segments: 24, bevel: 0 });
    return kit.deform(band, (p) => { p.y += p.z * 0.1; }); // von Hand geklebt, nicht ganz gerade
  });
  const pompon = kit.deform(kit.lathe([[0, -0.024], [0.015, -0.018], [0.0235, -0.005], [0.0235, 0.007], [0.015, 0.0195], [0, 0.024]], { segments: 14, bevel: 0 }), (p) => { const k = 1 + 0.07 * Math.sin(Math.atan2(p.x, p.z) * 7) * Math.cos(p.y * 90); p.x *= k; p.z *= k; });
  const inverse = toMatrix(SEAT).invert(), face = ([x, y, z]: V3): V3 => new Vector3(x, y, z).applyMatrix4(inverse).toArray();
  const half: V3[] = [[0.0885, 0.036, -0.002], [0.0935, -0.008, 0.012], [0.08, -0.05, 0.031], [0.045, -0.088, 0.051]];
  const elastic = kit.tube([new Vector3(RIM - 0.002, 0.002, 0).toArray(), ...half.map(face), face([0, -0.1045, 0.06]), ...[...half].reverse().map(([x, y, z]) => face([-x, y, z])), new Vector3(-RIM + 0.002, 0.002, 0).toArray()], 0.0018, { radial: 5 });
  const hat = new Group(), part = kit.part("partyhut", hat);
  hat.name = "hut";
  hat.add(kit.mesh(cone, "leuchten-violett"), ...[...bands, kit.place(pompon, { at: [0, TOP + 0.014, 0] }), elastic].map((g) => kit.mesh(kit.paintWear(g, { amount: 0.15, dirt: 0 }), "gold")));
  hat.children[0].userData.glow = 0.04; // bunt, aber keine Lampe
  new Matrix4().multiplyMatrices(toMatrix(spot), toMatrix(HEAD)).multiply(toMatrix(SEAT)).decompose(part.position, part.quaternion, part.scale);
  return part;
}

/** 0,5 s: fallen, stauchen, einmal federn, sitzen. */
export function hatClip(): AnimationClip {
  const keys: [t: number, y: number, tilt: number, squash: number][] = [[0, 0.42, 34, 1], [0.1, 0.31, 24, 1], [0.2, 0.09, 8, 1.06], [0.24, 0, 0, 1.04], [0.28, -0.006, -3, 0.8], [0.34, 0.03, -8, 1.1], [0.4, 0.012, -2, 1.03], [0.44, 0, 2, 0.94], [0.5, 0, 0, 1]];
  const t = keys.map((k) => k[0]);
  return new AnimationClip("aufsetzen", 0.5, [
    new VectorKeyframeTrack("hut.position", t, keys.flatMap((k) => [k[2] * 0.0012, k[1], 0])),
    new QuaternionKeyframeTrack("hut.quaternion", t, keys.flatMap((k) => new Quaternion().setFromEuler(new Euler(0, 0, (-k[2] * Math.PI) / 180)).toArray())),
    new VectorKeyframeTrack("hut.scale", t, keys.flatMap((k) => { const wide = 1 / Math.sqrt(k[3]); return [wide, k[3], wide]; })),
  ]);
}
