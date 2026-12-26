// Verbindet einen gezeichneten Raum mit der Laufzeit (FA-E-07, Engine-Konzept: Eingabe, Zeitmodell).
// Linksklick → Befehl `walkTo` (auf ein Interaktionsziel zu dessen `walkTo`-Punkt, FA-E-06), während eines Sprechtexts
// und einer Zwischensequenz `skip` (FA-E-18, FA-E-20). `actorMoved` → Transform des Akteurs und seine Stelle in der
// Zeichenreihenfolge über `place` (FA-E-02).
import { clickCommand } from "../core/interaction/menu.ts";
import type { Runtime } from "../core/runtime/runtime.ts";
import { PLAYER } from "../core/runtime/runtime.ts";
import { bindAnimations } from "./actorAnimation.ts";
import type { Point } from "../core/schema/index.ts";
import { bindPlaces } from "./figurePlaces.ts";
import { leftClickAction } from "./input/rightClick.ts";
import { targetAt } from "./input/targetAt.ts";
import { bindItems } from "./items/roomItems.ts";
import { bindProps } from "./props/roomProps.ts";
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
 * Hängt Eingabe und Bewegung an. Die Rückgabe löst beides wieder. Ein Linksklick auf ein Interaktionsziel führt zu
 * dessen `walkTo`-Punkt (FA-E-06, `clickCommand`), sonst zum Klickpunkt. Liegt der Punkt außerhalb der begehbaren
 * Fläche, verschiebt ihn der Kern (FA-E-09). Den Rechtsklick (Kontextmenü) bindet RoomView.
 */
export function bindRoom(room: BuiltRoom, runtime: Runtime): () => void {
  const off = runtime.events.on("actorMoved", (e) => room.place?.(e.actor, e));
  // Stand der Laufzeit übernehmen, falls er vom Spawn abweicht (z. B. nach erneutem Einhängen).
  room.place?.(PLAYER, runtime.state.player);
  for (const [actor, pose] of runtime.state.figures) room.place?.(actor, pose); // bewegte Nebenfiguren (FA-E-20)
  const offPlaces = room.place && bindPlaces(room.place, runtime); // mehrere Plätze je Figur (FA-E-49)
  // Nach `place`, damit jede Figur ihre Ansicht schon kennt (FA-E-12).
  const offAnimations = bindAnimations(room.animators ?? new Map(), runtime);
  // Raumteile nach visibleIf (FA-E-23).
  const offParts = room.parts && bindParts(room.parts, runtime);
  // Aufgenommene Gegenstände (FA-G-09).
  const offItems = bindItems(room.element, runtime);
  // Props nach visibleIf (FA-E-28).
  const offProps = room.props && bindProps(room.props, runtime);
  // Raumanimationen auf sichtbaren Teilen (FA-E-24).
  const offRoomAnimations = room.roomAnimations && bindRoomAnimations(room.roomAnimations, runtime);

  const onClick = (event: MouseEvent) => {
    if (event.button !== 0) return;
    // Nach dem Spielende nichts (FA-E-22), in Sprechtext oder Zwischensequenz `skip` (FA-E-18, FA-E-20).
    const action = leftClickAction(runtime);
    const point = toRoomPoint(room.element, event.clientX, event.clientY);
    if (action === "skip") runtime.dispatch({ type: "skip" });
    else if (action === "command" && point) runtime.dispatch(clickCommand(runtime.content, runtime.state, targetAt(event.target), point));
  };
  room.element.addEventListener("click", onClick);
  return () => {
    off();
    offPlaces?.();
    offAnimations();
    offParts?.();
    offItems();
    offProps?.();
    offRoomAnimations?.();
    room.element.removeEventListener("click", onClick);
  };
}
