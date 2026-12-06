// Hit-Test über das DOM (FA-E-05, Engine-Konzept: Schichten und Zeichenreihenfolge). Die Darstellung findet das
// Interaktionsziel unter dem Mauszeiger, der Kern kennt keine Bildschirmkoordinaten. Figuren und Gegenstände liegen
// über den Hotspots und fangen deren Klicks ab, Mittelebenen und Vordergrund lassen sie durch (`pointer-events: none`).
import { PLAYER } from "../../core/runtime/runtime.ts";
import { HOTSPOTS } from "../../core/scene/layers.ts";

const HOTSPOT = `g#${HOTSPOTS} [id^="hotspot-"]`;

/**
 * Ziel-ID wie im Kern (`findTarget`): `hotspot-<name>`, Figur-ID einer platzierten Figur oder Gegenstands-ID eines
 * platzierten Gegenstands. `undefined` für die Spielfigur und alles andere.
 */
export function targetAt(element: EventTarget | null): string | undefined {
  if (!(element instanceof Element)) return undefined;
  const actor = element.closest("[data-actor]");
  if (actor) {
    if (actor.getAttribute("data-actor") === PLAYER) return undefined;
    return actor.getAttribute("data-character") ?? actor.getAttribute("data-item") ?? undefined;
  }
  return element.closest(HOTSPOT)?.id;
}
