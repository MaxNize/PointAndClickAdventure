// Verbindet einen gezeichneten Raum mit der Laufzeit (FA-E-07, Engine-Konzept: Eingabe, Zeitmodell).
// Linksklick → Befehl `walkTo` mit dem Punkt in viewBox-Einheiten, während eines Sprechtexts `skip` (FA-E-18).
// `actorMoved` → Transform des Akteurs über `place`.
import type { Runtime } from "../core/runtime/runtime.ts";
import { PLAYER } from "../core/runtime/runtime.ts";
import { bindAnimations } from "./actorAnimation.ts";
import type { Point } from "../core/schema/index.ts";
import { bindItems } from "./items/roomItems.ts";
import { bindRoomAnimations } from "./roomAnimation.ts";
import { bindParts } from "./roomParts.ts";
import type { BuiltRoom } from "./roomSvg.ts";

/** Bildschirmpunkt in viewBox-Einheiten des Raums, über dieselbe Matrix wie die Darstellung. */
export function toRoomPoint(svg: SVGSVGElement, clientX: number, clientY: number): Point | undefined {
  const ctm = svg.getScreenCTM();
  if (!ctm) return undefined;
  const p = new DOMPoint(clientX, clientY).matrixTransform(ctm.inverse());
  return [p.x, p.y];
}

/**
 * Hängt Eingabe und Bewegung an. Die Rückgabe löst beides wieder. Klicks auf Hotspots und Akteure sind bis FA-E-05
 * ebenfalls Laufziele. Liegt der Punkt außerhalb der begehbaren Fläche, verschiebt ihn der Kern (FA-E-09).
 */
export function bindRoom(room: BuiltRoom, runtime: Runtime): () => void {
  const off = runtime.events.on("actorMoved", (e) => room.place?.(e.actor, e));
  // Stand der Laufzeit übernehmen, falls er vom Spawn abweicht (z. B. nach erneutem Einhängen).
  room.place?.(PLAYER, runtime.state.player);
  // Nach `place`, damit jede Figur ihre Ansicht schon kennt (FA-E-12).
  const offAnimations = bindAnimations(room.animators ?? new Map(), runtime);
  // Raumteile nach visibleIf (FA-E-23).
  const offParts = room.parts && bindParts(room.parts, runtime);
  // Aufgenommene Gegenstände (FA-G-09).
  const offItems = bindItems(room.element, runtime);
  // Raumanimationen auf sichtbaren Teilen (FA-E-24).
  const offRoomAnimations = room.roomAnimations && bindRoomAnimations(room.roomAnimations, runtime);

  const onClick = (event: MouseEvent) => {
    if (event.button !== 0) return;
    if (runtime.state.ended) return; // Nach dem Spielende schickt die Darstellung keine Befehle mehr (FA-E-22).
    const point = toRoomPoint(room.element, event.clientX, event.clientY);
    if (runtime.state.speech) runtime.dispatch({ type: "skip" });
    else if (point) runtime.dispatch({ type: "walkTo", point });
  };
  room.element.addEventListener("click", onClick);
  return () => {
    off();
    offAnimations();
    offParts?.();
    offItems();
    offRoomAnimations?.();
    room.element.removeEventListener("click", onClick);
  };
}
