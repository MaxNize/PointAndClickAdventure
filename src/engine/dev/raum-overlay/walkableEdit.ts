// Reine Logik des Raum-Overlays (FA-DEV-10): Punkte der begehbaren Fläche verschieben und in den Dateiinhalt von
// room.json übernehmen. Ohne DOM, damit node --test sie prüfen kann.
import type { Point } from "../../core/schema/common.ts";
import { DevContentError } from "../schreibweg/devContent.ts";

export type Walkable = { outer: Point[]; holes?: Point[][] };
/** Ring 0 ist `outer`, Ring n ≥ 1 ist `holes[n - 1]`. */
export type PointRef = { ring: number; index: number };

export const rings = (w: Walkable): Point[][] => [w.outer, ...(w.holes ?? [])];

/** Raumkoordinaten auf ganze viewBox-Einheiten runden. */
export const snap = (x: number, y: number): Point => [Math.round(x), Math.round(y)];

/** Neue Fläche, in der der Punkt `ref` auf `to` liegt. Die alte bleibt unverändert. */
export function movePoint(w: Walkable, ref: PointRef, to: Point): Walkable {
  const next = rings(w).map((ring, r) => ring.map((p, i) => (r === ref.ring && i === ref.index ? to : p)));
  const [outer = w.outer, ...holes] = next;
  return w.holes ? { outer, holes } : { outer };
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/**
 * Setzt `walkable.outer` und `walkable.holes` im Dateiinhalt von room.json. Alle anderen Schlüssel und ihre
 * Reihenfolge bleiben, auch die innerhalb von `walkable`. Wirft, wenn `raw` kein Raum mit `walkable` ist.
 */
export function applyWalkable(raw: unknown, w: Walkable): Record<string, unknown> {
  if (!isObject(raw) || !isObject(raw.walkable))
    throw new DevContentError("dev.room-invalid", "room.json hat kein Objekt „walkable“, erst den Validator grün machen");
  const walkable: Record<string, unknown> = { ...raw.walkable, outer: w.outer };
  if (w.holes) walkable.holes = w.holes;
  return { ...raw, walkable };
}
