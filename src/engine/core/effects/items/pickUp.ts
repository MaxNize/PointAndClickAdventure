// Effekt `pickUp` (FA-G-09, Asset-Vertrag: Aktionen und Raum, Platzierung Gegenstand). Nimmt den im aktuellen Raum
// platzierten Gegenstand auf: `addItem` und danach das Flag `item.<raum-id>.<gegenstand-id>.taken`. Ab dann ist die
// Platzierung nicht mehr im Raum (`isPlacedItemShown`). Lehnt `addItem` ab (Höchstmenge, FA-G-07), bleibt der
// Gegenstand liegen und das Flag bleibt ungesetzt.
import type { RuntimeError } from "../../runtime/events.ts";
import { isVisible } from "../../state/conditions.ts";
import { takenFlag } from "../../state/placedItems.ts";
import type { EffectHandler } from "../types.ts";

const fail = (code: string, message: string): { error: RuntimeError } => ({ error: { code, message } });

export const pickUp: EffectHandler<"pickUp"> = ({ content, state, world }, { item }) => {
  const room = state.room;
  const placement = content.rooms.get(room)?.def.items?.find((p) => p.item === item);
  if (!placement) return fail("item.not-in-room", `Gegenstand „${item}“ liegt nicht im Raum „${room}“`);
  if (state.flags.has(takenFlag(room, item)))
    return fail("item.already-taken", `Gegenstand „${item}“ wurde im Raum „${room}“ schon aufgenommen`);
  if (!isVisible(placement.visibleIf, state))
    return fail("item.not-in-room", `Gegenstand „${item}“ ist im Raum „${room}“ gerade nicht sichtbar (visibleIf)`);
  const before = state.inventory.get(item) ?? 0;
  world.addItem(item); // meldet selbst `inventory.quest-limit`, wenn es ablehnt
  if ((state.inventory.get(item) ?? 0) > before) world.setFlag(takenFlag(room, item));
};
