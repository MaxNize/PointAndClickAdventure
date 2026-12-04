// Aufgenommene Gegenstände verschwinden aus dem Raum (FA-G-09, Asset-Vertrag: Raum, Platzierung Gegenstand). Der Raum
// wird mit dem Stand beim Aufbau gezeichnet. Danach nimmt diese Bindung jeden platzierten Gegenstand aus dem DOM,
// dessen Flag `item.<raum-id>.<gegenstand-id>.taken` gesetzt ist: beim Einhängen (z. B. nach Hot Reload oder
// Raumwechsel) und bei jedem gesetzten Flag.
import type { Runtime } from "../../core/runtime/runtime.ts";
import { takenFlag } from "../../core/state/placedItems.ts";

/** Entfernt aufgenommene Gegenstände aus `room` und folgt danach `flagChanged`. Die Rückgabe meldet ab. */
export function bindItems(room: SVGSVGElement, runtime: Runtime): () => void {
  const roomId = room.getAttribute("data-room") ?? "";
  const removeTaken = () => {
    for (const g of room.querySelectorAll(":scope > g[data-item]"))
      if (runtime.state.flags.has(takenFlag(roomId, g.getAttribute("data-item") ?? ""))) g.remove();
  };
  removeTaken();
  return runtime.events.on("flagChanged", (e) => e.on && removeTaken());
}
