// Welche Animation zu Zustand und Ansicht einer Figur gehört (FA-E-12, Asset-Vertrag: Figur, Pflicht-Animationen).
// Reine Funktion ohne GSAP und DOM, damit sie in Node testbar ist (select.test.mjs).
import type { ActorActivity } from "../../core/runtime/activity.ts";
import type { View } from "../../core/scene/view.ts";
import type { Animations } from "../../core/schema/index.ts";

/**
 * Name der Animation für `activity` in `view`. Fehlt ihr die Ansicht (erlaubt bei `talk` in `back`), gilt `idle`.
 * `undefined`, wenn es auch `idle` dort nicht gibt oder animations.json fehlt. Dann bleibt die Figur in der Ruhepose.
 */
export function animationFor(animations: Animations | undefined, activity: ActorActivity, view: View): string | undefined {
  return [activity, "idle"].find((name) => animations?.[name]?.views[view] !== undefined);
}
