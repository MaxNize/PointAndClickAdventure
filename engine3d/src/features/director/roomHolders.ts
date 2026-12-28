// Reicht einen Raum an alle Teile der Regie, die etwas an ihm bauen (Ausblenden, gemalter Schatten, Szenen).
import type { RoomPart } from "../../world/context.ts";
import type { StageRoom } from "../../world/stage.ts";
import { finish } from "../../world/steps.ts";
import { undoableSteps } from "../../world/undoable.ts";

export type RoomHolder = { room?(room: StageRoom): RoomPart | Generator<string, RoomPart> | undefined };

/** Der Reihe nach hinein, dazwischen laufen Bilder, rückwärts heraus. Scheitert einer am Eingang oder bricht jemand ab, lassen alle den Raum wieder los. Am Ausgang räumen trotz Fehler alle auf. */
export const enteringAll = (room: StageRoom, holders: readonly RoomHolder[]): Generator<string, RoomPart> => undoableSteps(function* (later) {
  const parts: RoomPart[] = [];
  for (const holder of holders) {
    const made = holder.room?.(room), part = made && "next" in made ? yield* made : made;
    if (!part) continue;
    later(() => part.dispose());
    parts.push(part);
    yield "Regie";
  }
  return { update(t) { for (const part of parts) part.update?.(t); } };
});
/** Dasselbe in einem Zug */
export const enterAll = (room: StageRoom, holders: readonly RoomHolder[]): RoomPart => finish(enteringAll(room, holders));
