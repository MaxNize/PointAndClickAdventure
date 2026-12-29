// Raumteile, die mit einer Änderung an Flags oder Inventar erscheinen oder verschwinden (FA-E-23).
import type { ContentIndex } from "../content/load.ts";
import { partChanges, partVisibility } from "../scene/parts.ts";
import type { EngineEvents, EventBus } from "./events.ts";
import type { GameState } from "./state.ts";

/** Umschließt jede Änderung an Flags oder Inventar (`around` in world.ts) und meldet jedes Raumteil, das dadurch wechselt. */
export function changeWorld(content: ContentIndex, state: GameState, events: EventBus<EngineEvents>, change: () => void) {
  const room = content.rooms.get(state.room)?.def ?? {};
  const before = partVisibility(room, state);
  change();
  for (const e of partChanges(before, partVisibility(room, state))) events.emit("partVisibilityChanged", e);
}
