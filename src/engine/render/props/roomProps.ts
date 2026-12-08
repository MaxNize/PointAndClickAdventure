// Props nach `visibleIf` ein- und ausblenden (FA-E-28, Asset-Vertrag: Prop). Der Raum zeichnet jede Platzierung. Diese
// Bindung setzt beim Einhängen und nach jedem Wechsel von Flags oder Inventar `display` nach `propVisibility`.
import type { Runtime } from "../../core/runtime/runtime.ts";
import { propVisibility } from "../../core/scene/props.ts";

/** Blendet die Props in `room` nach dem Zustand der Laufzeit ein und aus. Die Rückgabe meldet ab. */
export function bindProps(room: SVGSVGElement, runtime: Runtime): () => void {
  const roomId = room.getAttribute("data-room") ?? "";
  const update = () => {
    const def = runtime.content.rooms.get(roomId)?.def;
    if (!def) return;
    const visible = propVisibility(def, runtime.state);
    for (const g of room.querySelectorAll<SVGGElement>(":scope > g[data-prop]"))
      g.style.display = visible.get(g.getAttribute("data-actor") ?? "") === false ? "none" : "";
  };
  update();
  const offFlags = runtime.events.on("flagChanged", update);
  const offInventory = runtime.events.on("inventoryChanged", update);
  return () => {
    offFlags();
    offInventory();
  };
}
