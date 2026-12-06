// Raumteile ein- und ausblenden (FA-E-23, Engine-Konzept: SVG einbetten). Die Teile (`data-part`) stammen aus den
// Ebenen des Raum-SVG, nie aus eingebetteten Figuren. Sichtbar heißt: kein `display: none` am Teil.
import type { Runtime } from "../core/runtime/runtime.ts";
import { partVisibility } from "../core/scene/parts.ts";
import type { Room } from "../core/schema/index.ts";
import type { WorldState } from "../core/state/conditions.ts";

export type RoomParts = {
  /** Blendet ein Teil ein oder aus. Unbekannte Namen ändern nichts. */
  show(part: string, visible: boolean): void;
  /** Setzt alle Teile mit `visibleIf` auf den Stand von `state`. */
  showAll(state: WorldState): void;
};

/** Teile aus den Ebenen `layers` des Raums `room`. */
export function roomParts(layers: readonly Element[], room: Pick<Room, "parts">): RoomParts {
  const byName = new Map<string, SVGElement[]>();
  for (const layer of layers)
    for (const el of layer.querySelectorAll<SVGElement>("[data-part]")) {
      const name = el.getAttribute("data-part") ?? "";
      byName.set(name, [...(byName.get(name) ?? []), el]);
    }
  const show = (part: string, visible: boolean) => {
    // Leerer Wert entfernt die Angabe, damit Angaben aus dem Raum-SVG wieder gelten.
    for (const el of byName.get(part) ?? []) el.style.display = visible ? "" : "none";
  };
  return { show, showAll: (state) => partVisibility(room, state).forEach((visible, part) => show(part, visible)) };
}

/** Übernimmt den Stand der Laufzeit und folgt danach `partVisibilityChanged`. Die Rückgabe meldet ab. */
export function bindParts(parts: RoomParts, runtime: Runtime): () => void {
  parts.showAll(runtime.state);
  return runtime.events.on("partVisibilityChanged", (e) => parts.show(e.part, e.visible));
}
