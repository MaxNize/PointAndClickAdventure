// Passt einen Spielstand an, dessen Inhalt sich seither geändert hat (docs/vertrag/spielstand.md, FA-E-58). Am gespeicherten Text ändert
// das nichts. Ein umbenanntes Flag lässt sich nicht erkennen: Es bleibt stehen, das neue fehlt.
import { neverSetFlags, collectUses } from "@engine/core/content/references.ts";
import type { ContentIndex } from "@engine/core/content/load.ts";
import { closestWalkablePoint } from "@engine/core/geometry/closestPoint.ts";
import { isInWalkable } from "@engine/core/geometry/polygon.ts";
import type { RuntimeError } from "@engine/core/runtime/events.ts";
import { checkSavedState } from "@engine/core/save/checkState.ts";
import type { Point } from "@engine/core/schema/common.ts";
import type { Room } from "@engine/core/schema/index.ts";
import type { SavedState } from "@engine/core/schema/state.ts";

/** `lost`: Gegenstände, die es nicht mehr gibt oder von denen man nicht mehr so viele haben darf */
export type Fitted = { ok: true; state: SavedState; lost: string[] } | { ok: false; error: RuntimeError };

/** Der Standort, sonst der nächste begehbare Punkt, sonst der erste Eingang */
function placeIn({ walkable, spawns }: Room, at: Point): Point {
  const near = [at, closestWalkablePoint(walkable, at)].find((p) => isInWalkable(walkable, p)), [first] = Object.values(spawns);
  return near ?? (first ? [first.x, first.y] : at);
}

function fitItems(content: ContentIndex, inventory: SavedState["inventory"]) {
  const lost: string[] = [];
  const kept = inventory.flatMap(({ item, count }) => {
    const def = content.items.get(item)?.def, most = def ? def.maxCount ?? count : 0;
    if (count > most) lost.push(def?.name ?? item);
    return most > 0 ? [{ item, count: Math.min(count, most) }] : [];
  });
  return { inventory: kept, lost };
}

/** Flags, die im heutigen Inhalt niemand setzt. Sie stören nicht, helfen aber beim Suchen, wenn es an einer Stelle nicht weitergeht. */
export const unknownFlags = (content: ContentIndex, { flags }: SavedState): string[] =>
  neverSetFlags({ ...collectUses(content), flagsRead: flags.map((flag) => ({ flag, file: "", where: "" })) }).map(({ flag }) => flag);

export function fitState(content: ContentIndex, saved: SavedState): Fitted {
  const room = content.rooms.get(saved.room);
  if (!room) return { ok: false, error: { code: "stand.room-gone", message: "Den Ort, an dem du warst, gibt es nicht mehr." } };
  const { inventory, lost } = fitItems(content, saved.inventory), [x, y] = placeIn(room.def, [saved.player.x, saved.player.y]);
  const state = { ...saved, player: { ...saved.player, x, y }, inventory }, left = checkSavedState(content, state);
  return left ? { ok: false, error: { code: "stand.unreadable", message: `Der Spielstand passt nicht zum Spiel: ${left.message}` } } : { ok: true, state, lost };
}
