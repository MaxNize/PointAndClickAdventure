// Laufen der Spielfigur (FA-E-07, Engine-Konzept: Zeitmodell sowie Raum, Koordinaten und Tiefe).
// `planWalk` legt den Weg fest, `advance` bewegt die Figur in der Zeit des Kerns entlang dieses Wegs.
import { closestWalkablePoint } from "../geometry/closestPoint.ts";
import { findPath, type Walkable } from "../pathfinding/findPath.ts";
import { depthScale } from "../scene/depth.ts";
import { facingFromMotion } from "../scene/view.ts";
import type { Point, Room } from "../schema/index.ts";
import type { RuntimeError } from "./events.ts";
import type { PlayerState } from "./state.ts";

export type WalkResult = { ok: true } | { ok: false; error: RuntimeError };

/**
 * Weg von der aktuellen Position zu `target`. Liegt `target` außerhalb der begehbaren Fläche, führt der Weg zum
 * nächstgelegenen Randpunkt (FA-E-09). Ein laufender Weg wird ersetzt. Ohne Weg bleibt der alte Zustand.
 */
export function planWalk(walkable: Walkable, player: PlayerState, target: Point): WalkResult {
  const goal = closestWalkablePoint(walkable, target);
  const result = findPath(walkable, [player.x, player.y], goal);
  if (!result.ok) return result;
  player.path = result.path.slice(1);
  return { ok: true };
}

/**
 * Bewegt die Figur um `dtMs` Millisekunden entlang ihres Wegs. Ein großer Schritt läuft über mehrere Wegpunkte
 * und endet genau auf dem Ziel. Die Geschwindigkeit ist `speed` (Raumeinheiten je Sekunde bei Skalierung 1) mal
 * Tiefenskalierung am Anfang jedes Teilstücks. Die Blickrichtung folgt dem Teilstück (FA-E-11).
 * @returns true, wenn sich die Figur bewegt hat
 */
export function advance(player: PlayerState, room: Room, speed: number, dtMs: number): boolean {
  if (player.path.length === 0 || !(dtMs > 0)) return false;
  let seconds = dtMs / 1000;
  while (seconds > 0 && player.path.length > 0) {
    const [tx, ty] = player.path[0] as Point;
    const dx = tx - player.x;
    const dy = ty - player.y;
    const d = Math.hypot(dx, dy);
    const v = speed * depthScale(player.y, room.depth);
    player.facing = facingFromMotion(dx, dy, player.facing);
    if (d <= v * seconds) {
      player.x = tx;
      player.y = ty;
      player.path.shift();
      seconds -= d / v;
    } else {
      player.x += (dx / d) * v * seconds;
      player.y += (dy / d) * v * seconds;
      seconds = 0;
    }
  }
  return true;
}
