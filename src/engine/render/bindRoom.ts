// Verbindet einen gezeichneten Raum mit der Laufzeit (FA-E-07, Engine-Konzept: Eingabe, Zeitmodell).
// Linksklick → Befehl `walkTo` mit dem Punkt in viewBox-Einheiten. `actorMoved` → Transform des Akteurs über `place`.
import { clickCommand } from "../core/interaction/menu.ts";
import type { Runtime } from "../core/runtime/runtime.ts";
import { PLAYER } from "../core/runtime/runtime.ts";
import { bindAnimations } from "./actorAnimation.ts";
import type { Point } from "../core/schema/index.ts";
import { targetAt } from "./input/targetAt.ts";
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
  // Nach `place`, damit jede Figur ihre Ansicht schon kennt (FA-E-12).
  const offAnimations = bindAnimations(room.animators ?? new Map(), runtime);
  // Raumteile nach visibleIf (FA-E-23).
  const offParts = room.parts && bindParts(room.parts, runtime);

  const onClick = (event: MouseEvent) => {
    if (event.button !== 0) return;
    const point = toRoomPoint(room.element, event.clientX, event.clientY);
    if (point) runtime.dispatch(clickCommand(runtime.content, runtime.state, targetAt(event.target), point));
  };
  room.element.addEventListener("click", onClick);
  return () => {
    off();
    offAnimations();
    offParts?.();
    room.element.removeEventListener("click", onClick);
  };
}
