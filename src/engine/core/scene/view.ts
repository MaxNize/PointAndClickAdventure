// Ansicht aus der Laufrichtung (FA-E-11, Engine-Konzept: Ansicht). Ist die horizontale Bewegung größer als die
// vertikale, zeigt die Figur die Seitenansicht, nach links gespiegelt. Sonst die Vorder- oder Rückansicht.
import type { Character, Facing } from "../schema/index.ts";

/** Ansichten einer Figur: side, front, back (wie in character.json). */
export type View = keyof Character["pivots"];
export type ActorView = { facing: Facing; view: View; flipped: boolean };

/**
 * Blickrichtung aus dem Bewegungsvektor in viewBox-Einheiten, y nach unten.
 * - |dx| > |dy|: left bzw. right. Sonst front bzw. back, auch bei |dx| = |dy| (Wortlaut „sonst“).
 * - Annahme: dy > 0 (nach unten, auf den Betrachter zu) heißt front, dy < 0 heißt back.
 * - dx = dy = 0: Die bisherige Blickrichtung `previous` bleibt.
 */
export function facingFromMotion(dx: number, dy: number, previous: Facing): Facing {
  if (dx === 0 && dy === 0) return previous;
  if (Math.abs(dx) > Math.abs(dy)) return dx < 0 ? "left" : "right";
  return dy > 0 ? "front" : "back";
}

// Dieselbe Zuordnung wie VIEW_OF und die Spiegelung bei „left“ in render/actorSvg.ts.
const VIEW_OF: Record<Facing, View> = { left: "side", right: "side", front: "front", back: "back" };

/** Ansicht und Spiegelung zu einer Blickrichtung. Gespiegelt wird nur die Seitenansicht nach links. */
export function viewOfFacing(facing: Facing): ActorView {
  return { facing, view: VIEW_OF[facing], flipped: facing === "left" };
}

/** Blickrichtung, Ansicht und Spiegelung aus dem Bewegungsvektor. */
export function viewFromMotion(dx: number, dy: number, previous: Facing): ActorView {
  return viewOfFacing(facingFromMotion(dx, dy, previous));
}
