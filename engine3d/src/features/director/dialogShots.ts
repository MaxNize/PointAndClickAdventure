// Welche Ansicht ein Gespräch zeigt: Schuss auf den Sprecher, Gegenschuss auf Lio. Die Ansichten stehen in
// world3d/<raum>/cameras.json unter `gespraech-<dialog>-<sprecher>`, hier ist nur Rechnung ohne Szene.
import type { Vector3 } from "three";
import { placementsOf } from "@engine/core/scene/placement.ts";
import type { Point, Room } from "@engine/core/schema/index.ts";
import type { WorldState } from "@engine/core/state/conditions.ts";
import { METERS_PER_UNIT, type RoomFrame } from "../../world/roomFrame.ts";
import type { RoomCamera } from "../../world/schema.ts";
import { glide, type Shot } from "./desk.ts";

export const PLAYER_SPEAKER = "player";
export const shotName = (dialog: string, speaker: string) => `gespraech-${dialog}-${speaker}`;
/** Eigene Ansicht einer Antwort, darf fehlen. Sie gilt für alle Sätze des Knotens, erst die Auswahl schneidet wieder auf Lio. */
export const nodeShotName = (dialog: string, node: string) => shotName(dialog, `knoten-${node}`);

/** Nach dem Schnitt gleitet die Kamera noch so lange nach (s), und so viel weiter weg fängt sie an (Anteil am Abstand). */
export const SETTLE_SEC = 2.4, SETTLE = 0.07;
/** Stärke der Unschärfe hinter dem Sprecher. Wirkt erst, wenn die Bildkette Tiefenschärfe eingeschaltet hat. */
const BLUR = 2;

export type Talk = { dialog: string; partner: string; /** Plätze im Grundriss */ stand: Point; at: Point };

/** Gespräche eines Raums: wer angesprochen wird und wo beide dabei stehen. Mit `state` nur an den Plätzen, die gerade gelten (FA-E-49). */
export function talksOf(def: Room, state?: WorldState): Talk[] {
  const dialogs = (value: unknown): string[] => {
    if (typeof value !== "object" || value === null) return [];
    const { type, dialog } = value as { type?: unknown; dialog?: unknown };
    return [...(type === "startDialog" && typeof dialog === "string" ? [dialog] : []), ...Object.values(value).flatMap(dialogs)];
  };
  return (state ? placementsOf(def, state) : def.characters ?? []).flatMap((c) => [...new Set(dialogs(c))].map((dialog): Talk => ({ dialog, partner: c.character, stand: [c.walkTo.x, c.walkTo.y], at: [c.x, c.y] })));
}

/** Bild einer Ansicht `sec` Sekunden nach dem Schnitt. Der Blickpunkt ist das Gesicht oder nahe daran, dort liegt die Schärfe. */
export function shotAt(frame: RoomFrame, { position, target, fov, focus }: RoomCamera, sec: number): Shot {
  const world = ([x, y, z]: RoomCamera["position"]) => frame.toWorld([x / METERS_PER_UNIT, z / METERS_PER_UNIT], y);
  const to = world(target), off = world(position).sub(to), reach = off.length(), back = 1 + SETTLE * (1 - glide(sec / SETTLE_SEC));
  return {
    position: to.clone().addScaledVector(off, back), target: to, fov, blur: BLUR,
    focus: focus === undefined ? to.clone() : to.clone().addScaledVector(off, 1 - focus / reach),
  };
}

/** Wen das Bild zeigt: den Sprecher, bei der Auswahl Lio, dazwischen weiter den letzten. */
export function speakerOf(speech: { actor: string; character: string } | undefined, choosing: boolean, last: string | undefined): string | undefined {
  if (speech) return speech.actor === PLAYER_SPEAKER ? PLAYER_SPEAKER : speech.character;
  return choosing ? PLAYER_SPEAKER : last;
}

/** Steht jemand auf seinem Platz? Waagerecht, 30 cm Spiel: Lios Körper bleibt etwas hinter dem Kern zurück. */
export const inPlace = (frame: RoomFrame, body: Vector3, [x, y]: Point) => {
  const [bx, by] = frame.toPlan(body);
  return Math.hypot(bx - x, by - y) * METERS_PER_UNIT < 0.3;
};
