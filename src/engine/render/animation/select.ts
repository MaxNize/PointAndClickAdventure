// Welche Animation zu Zustand und Ansicht einer Figur gehört (FA-E-12, FA-DEV-19, Asset-Vertrag: Figur, Pflicht-Animationen).
// Reine Funktionen ohne GSAP und DOM, damit sie in Node testbar sind (select.test.mjs). Dazu die erzwungene Animation
// des Testraums (FA-DEV-19), die vor dem Zustand gilt. Im Spiel wird nie eine erzwungen.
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

/** Von außen erzwungene Animation (Testraum, FA-DEV-19). `loop` ersetzt `loop` aus animations.json. */
export type ForcedAnimation = { name: string; loop: boolean };
/** Was eine Figur spielt. Ohne `loop` gilt `loop` aus animations.json. */
export type AnimationChoice = { name: string; loop?: boolean };

/**
 * Animation in `view`: eine erzwungene geht vor dem Zustand `activity`. Fehlt ihr die Ansicht, gilt `idle` mit `loop`
 * aus der Datei, wie bei `animationFor`. Ohne `forced` dasselbe Ergebnis wie `animationFor`.
 */
export function chooseAnimation(
  animations: Animations | undefined, activity: ActorActivity, view: View, forced?: ForcedAnimation,
): AnimationChoice | undefined {
  const name = animationFor(animations, forced?.name ?? activity, view);
  if (name === undefined) return undefined;
  return forced?.name === name ? { name, loop: forced.loop } : { name };
}
