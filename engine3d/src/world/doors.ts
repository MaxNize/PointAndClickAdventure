// Türen zwischen zwei Räumen (world3d, `doors`). Ein Asset je Türpaar, vorn (+Z) ist die Seite, in die der Flügel
// aufschlägt: die Rotunde. Alles hier folgt aus den Lagen der Assets, kein Raum ist fest verdrahtet.
import { Vector3 } from "three";
import type { Point } from "@engine/core/schema/index.ts";
import { DEFAULT_OUTLINE } from "./roomShape.ts";
import { assetPose, createRoomFrame } from "./roomFrame.ts";
import type { DoorDef, Room3D } from "./schema.ts";

/** Öffnung und Wandstärke in Metern, für jede Tür gleich (grundriss.md, „Türen“) */
export const DOOR_SIZE = { width: 1.1, height: 2.35, wall: 0.4 } as const;

export type Door = {
  asset: string;
  /** Raum, in den der Flügel aufschlägt, und der Raum hinter der Wand */
  front: string; back: string;
  /** Mitte der Öffnung am Boden, in der vorderen Wandfläche */
  position: Vector3;
  /** waagerechte Einheitsrichtung von vorn durch die Tür nach hinten */
  into: Vector3;
  /** Winkel des offenen Flügels in Grad */
  leaf: number;
  /** steht immer offen, statt des Flügels vergeht der Lichtschleier */
  open: boolean;
  /** Seite, auf der die Kamera vorn zur Tür kommt, von vorn gesehen: 1 rechts, −1 links, 0 frei */
  side: -1 | 0 | 1;
};

type Worlds = ReadonlyMap<string, Room3D>;

const center = (room: Room3D): Point => {
  const ring = room.frame.outline ?? DEFAULT_OUTLINE;
  return [0, 1].map((k) => ring.reduce((s, p) => s + p[k]!, 0) / ring.length) as [number, number];
};

/** Die Tür, die zwei Räume verbindet, unabhängig von der Reihenfolge */
export function doorBetween(worlds: Worlds, a: string, b: string): Door | undefined {
  const [first, second] = [worlds.get(a), worlds.get(b)];
  if (!first || !second || a === b) return undefined;
  const entry = Object.values(first.doors).find((d) => Object.values(second.doors).some((o) => o.asset === d.asset));
  const placed = entry && first.assets.find((x) => x.id === entry.asset);
  if (!placed) return undefined;
  const { position, rotationY } = assetPose(first.frame, placed);
  const into = new Vector3(-Math.sin(rotationY), 0, -Math.cos(rotationY));
  const inFront = createRoomFrame(first.frame).toWorld(center(first), 0).sub(position).dot(into) < 0;
  const front = inFront ? first : second, own = Object.values(front.doors).find((d) => d.asset === entry.asset)!;
  return { asset: entry.asset, front: front.id, back: inFront ? b : a, position, into, leaf: own.leaf, open: own.open ?? false, side: own.side ?? 0 };
}

/** Der Eintrag der gemeinsamen Tür in dem Raum, aus dem es hinausgeht. `how` gilt nur für diese Richtung. */
export function doorFrom(worlds: Worlds, from: string, to: string): DoorDef | undefined {
  const door = doorBetween(worlds, from, to);
  return door && Object.values(worlds.get(from)!.doors).find((d) => d.asset === door.asset);
}

/** Dürfen diese Räume zusammen gezeichnet werden? Säle überlappen sich in der Welt, nur Nachbarn an einer Tür passen zusammen. */
export function overlapping(worlds: Worlds, ids: readonly string[]): string | undefined {
  const rooms = [...new Set(ids)];
  if (rooms.length <= 1 || (rooms.length === 2 && doorBetween(worlds, rooms[0]!, rooms[1]!))) return undefined;
  return `stage.rooms-overlap: ${rooms.map((r) => `„${r}“`).join(", ")} zugleich sichtbar, erlaubt sind höchstens zwei Räume mit gemeinsamer Tür`;
}
