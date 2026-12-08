// Props im gezeichneten Raum (FA-E-28, Asset-Vertrag: Prop). Der Raum zeichnet jede Platzierung. Diese Bindung setzt
// beim Einhängen und nach jedem Wechsel von Flags oder Inventar `display` nach `propVisibility`. Maßgeblich ist die
// Raumdefinition, mit der der Raum gebaut wurde, nicht `runtime.content`: Nach Hot Reload bindet der neue Raum, bevor
// die Laufzeit den neuen Inhalt bekommt (FA-DEV-08).
import type { Runtime } from "../../core/runtime/runtime.ts";
import { propVisibility } from "../../core/scene/props.ts";
import type { Room } from "../../core/schema/index.ts";
import type { WorldState } from "../../core/state/conditions.ts";

export type RoomProps = {
  /** Setzt alle Props auf den Stand von `state`. */
  showAll(state: WorldState): void;
};

/** Props des gezeichneten Raums `svg`, gebaut aus der Definition `room`. */
export function roomProps(svg: SVGSVGElement, room: Pick<Room, "props">): RoomProps {
  return {
    showAll: (state) => {
      const visible = propVisibility(room, state);
      for (const g of svg.querySelectorAll<SVGGElement>(":scope > g[data-prop]"))
        g.style.display = visible.get(g.getAttribute("data-actor") ?? "") === false ? "none" : "";
    },
  };
}

/** Übernimmt den Stand der Laufzeit und folgt danach Flags und Inventar. Die Rückgabe meldet ab. */
export function bindProps(props: RoomProps, runtime: Runtime): () => void {
  const update = () => props.showAll(runtime.state);
  update();
  const offFlags = runtime.events.on("flagChanged", update);
  const offInventory = runtime.events.on("inventoryChanged", update);
  return () => {
    offFlags();
    offInventory();
  };
}

/**
 * Ein Prop hat keine Verben und fängt keine Klicks ab, auch nicht über Kinder, die in prop.svg ein eigenes
 * `pointer-events` setzen (Attribut oder `style`). Klicks gehen an Hotspot oder Boden darunter (FA-E-28).
 */
export function makeInert(outer: SVGGElement): void {
  outer.setAttribute("pointer-events", "none");
  for (const el of outer.querySelectorAll<SVGElement>("*")) {
    el.removeAttribute("pointer-events");
    el.style.removeProperty("pointer-events");
  }
}
