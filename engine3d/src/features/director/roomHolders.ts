// Reicht einen Raum an alle Teile der Regie, die etwas an ihm bauen (Ausblenden, gemalter Schatten, Szenen).
import type { RoomPart } from "../../world/context.ts";
import type { StageRoom } from "../../world/stage.ts";

export type RoomHolder = { room?(room: StageRoom): RoomPart | undefined };

/** Der Reihe nach hinein, rückwärts heraus. Scheitert einer am Eingang, lassen alle den Raum wieder los. Am Ausgang räumen trotz Fehler alle auf. */
export function enterAll(room: StageRoom, holders: readonly RoomHolder[]): RoomPart {
  const parts: RoomPart[] = [];
  const dispose = () => {
    const errors: unknown[] = [];
    for (const part of parts.splice(0).reverse()) try { part.dispose(); } catch (e) { errors.push(e); }
    if (errors.length) throw errors[0];
  };
  try { for (const holder of holders) { const part = holder.room?.(room); if (part) parts.push(part); } } catch (e) {
    try { dispose(); } catch { /* der erste Fehler zählt */ }
    throw e;
  }
  return { update(t) { for (const part of parts) part.update?.(t); }, dispose };
}
