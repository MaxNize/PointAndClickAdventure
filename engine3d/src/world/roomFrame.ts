// Einzige Stelle, die zwischen Grundriss (Einheiten der Engine), Raum und Welt umrechnet (grundriss.md, „Welt“).
// 1 Einheit = 0,5 cm. Raumlokal gilt X = 0,005·x, Z = 0,005·y. Der Raum steht mit `position` und Drehung um y in der Welt.
import { Vector3 } from "three";
import type { Facing, Point } from "@engine/core/schema/index.ts";
import { floorHeight, METERS_PER_UNIT, outlineEdges } from "./roomShape.ts";
import type { Room3D } from "./schema.ts";

export { METERS_PER_UNIT };

export type RoomFrame = {
  /** Punkt des Grundrisses in der Höhe `h` (m über Raumnull) → Welt. Ohne `h` auf dem Boden, der steigen kann. */
  toWorld(p: Point, h?: number): Vector3;
  /** Bodenhöhe über Raumnull in Metern */
  floorAt(p: Point): number;
  /** Welt → Grundriss, die Höhe entfällt */
  toPlan(v: Vector3): Point;
  /** Drehung um y in der Welt für ein Modell, das in Ruhe nach +Z blickt, von −π (ausgeschlossen) bis π */
  yawOf(f: Facing): number;
  /** Raumfläche als Halbebenen im Grundriss, innen ist `nx·x + ny·y ≤ d` */
  readonly edges: readonly { nx: number; ny: number; d: number }[];
};

const LOCAL_YAW: Record<Facing, number> = { front: 0, right: 90, back: 180, left: -90 };

/** Grad → Bogenmaß in (−π, π], damit gleiche Richtungen gleiche Zahlen sind. */
const wrapDeg = (deg: number) => ((-(((-deg + 180) % 360) + 360) % 360 + 180) * Math.PI) / 180;

export function createRoomFrame(frame: Room3D["frame"]): RoomFrame {
  const [px, py, pz] = frame.position, a = (frame.rotationY * Math.PI) / 180;
  const [c, s] = [Math.cos(a) * METERS_PER_UNIT, Math.sin(a) * METERS_PER_UNIT], back = METERS_PER_UNIT ** 2;
  const floorAt = (p: Point) => floorHeight(frame.floor, p);
  return {
    floorAt, edges: outlineEdges(frame),
    // Dieselbe Drehung wie `rotation.y` in three
    toWorld: ([x, y], h = floorAt([x, y])) => new Vector3(px + c * x + s * y, py + h, pz - s * x + c * y),
    toPlan: (v) => [(c * (v.x - px) - s * (v.z - pz)) / back, (s * (v.x - px) + c * (v.z - pz)) / back],
    yawOf: (f) => wrapDeg(LOCAL_YAW[f] + frame.rotationY),
  };
}

/** Lage eines Assets in der Welt: Ursprung und Drehung um y in Bogenmaß. */
export function assetPose(frame: Room3D["frame"], a: Room3D["assets"][number]): { position: Vector3; rotationY: number } {
  return { position: createRoomFrame(frame).toWorld(a.at ?? [0, 0], a.elevation ?? 0), rotationY: wrapDeg((a.rotationY ?? 0) + frame.rotationY) };
}

/** Assets, die in mehreren Räumen an derselben Stelle der Welt stehen (Türen). Die Bühne baut sie nur einmal. */
export function sharedAssets(rooms: Iterable<Room3D>): string[] {
  const seen = new Map<string, ReturnType<typeof assetPose>[]>(), shared = new Set<string>();
  for (const room of rooms) for (const a of room.assets) {
    const pose = assetPose(room.frame, a), others = seen.get(a.id) ?? [];
    if (others.some((o) => samePose(o, pose))) shared.add(a.id);
    seen.set(a.id, [...others, pose]);
  }
  return [...shared];
}

/** Höchstens 2 mm und 0,1° auseinander: Lagen im Grundriss sind gerundet. */
export function samePose(a: ReturnType<typeof assetPose>, b: ReturnType<typeof assetPose>): boolean {
  const turn = Math.abs(Math.atan2(Math.sin(a.rotationY - b.rotationY), Math.cos(a.rotationY - b.rotationY)));
  return a.position.distanceTo(b.position) < 0.002 && turn < 0.1 * (Math.PI / 180);
}
