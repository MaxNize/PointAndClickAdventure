// Standardkamera eines Raums (world3d, `cameras.standard`) und wie sie Lio folgt. Raumlokale Meter, y oben. Reine
// Zahlen, damit auch Prüfungen in Node damit rechnen. features/director darf in world3d/<raum>/cameras.json weitere Ansichten ergänzen.
import type { Point } from "@engine/core/schema/index.ts";
import { annexAt } from "./roomShape.ts";
import type { Room3D, RoomCamera, Vec3 } from "./schema.ts";

export type FollowRule = {
  /** Bis `deadZone` Meter seitlich von `center` steht die Kamera, darüber gleiten Position und Blickpunkt mit `factor` mit. */
  center: number; deadZone: number; factor: number;
  /** Fährt mit nach hinten, sobald Lio näher als `from` an der Rückwand steht (raumlokales z). Der Blickpunkt bleibt, außer mit `target`. */
  ahead?: { from: number; factor: number; target?: boolean };
};
export type StandardView = {
  position: Vec3; target: Vec3;
  /** senkrechter Bildwinkel in Grad bei 16:9 */
  fov: number;
  follow: FollowRule;
};

/** Gilt für Räume ohne eigene Angabe (grundriss.md, „Kamera“). */
export const DEFAULT_VIEW: StandardView = {
  position: [4.8, 2.5, 11.3], target: [4.8, 1.75, 1.5], fov: 34,
  follow: { center: 4.8, deadZone: 2.4, factor: 0.5 },
};
export const ASPECT = 16 / 9;
/** Dauer, in der die Kamera Lio nachgleitet */
export const FOLLOW_SEC = 0.6;

const viewOf = (own: RoomCamera): StandardView => ({ position: own.position, target: own.target, fov: own.fov, follow: own.follow ?? { center: own.target[0], deadZone: 0, factor: 0 } });

export const standardView = ({ cameras }: Pick<Room3D, "cameras">): StandardView => (cameras.standard ? viewOf(cameras.standard) : DEFAULT_VIEW);

/** Was `viewAt` von einem Raum braucht */
export type Viewed = Pick<Room3D, "cameras" | "annex">;

/** Die Ansicht dort, wo Lio steht: im Anbau dessen eigene, sonst die Standardansicht. Hängt nur am Ort, gilt also auch nach dem Laden. */
export function viewAt(world: Viewed, player: Point): StandardView {
  const name = annexAt(world.annex, player), own = name === undefined ? undefined : world.cameras[world.annex![name]!.camera];
  return own ? viewOf(own) : standardView(world);
}

/** Verschiebung der Kamera in Metern, wenn Lio raumlokal bei `x`, `z` steht: `x` samt Blickpunkt, `z` nur die Kamera, außer mit `ahead.target`. */
export function followShift({ follow }: Pick<StandardView, "follow">, x: number, z = Infinity): { x: number; z: number } {
  const { center, deadZone, factor, ahead } = follow, off = x - center;
  return { x: Math.sign(off) * factor * Math.max(0, Math.abs(off) - deadZone), z: ahead ? -ahead.factor * Math.max(0, ahead.from - z) : 0 };
}

/** Auge und Blickpunkt, raumlokal, wenn Lio am Grundrisspunkt `player` steht. Ohne `player` die ungefolgte Mitte. */
export function followed(view: StandardView, player?: readonly [number, number]): { position: Vec3; target: Vec3 } {
  const s = player ? followShift(view, player[0] * 0.005, player[1] * 0.005) : { x: 0, z: 0 }, { position: p, target: t } = view;
  return { position: [p[0] + s.x, p[1], p[2] + s.z], target: [t[0] + s.x, t[1], t[2] + (view.follow.ahead?.target ? s.z : 0)] };
}
