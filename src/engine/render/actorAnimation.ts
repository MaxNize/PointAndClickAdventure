// Figurenanimation im Raum (FA-E-12, Engine-Konzept: Zeitmodell). Jede Figur spielt die Animation ihres Zustands aus
// dem Kern (`idle`, `walk`, `talk`) in der Ansicht, die actorPose.ts gerade zeigt. Wechseln Zustand oder Ansicht, stoppt
// die alte Animation (Ruhepose) und die neue startet. Abgespielt wird mit dem Keyframe-Player (FA-DEV-15).
import type { CharacterEntry } from "../core/content/load.ts";
import type { ActorActivity } from "../core/runtime/activity.ts";
import { actorActivity, type Runtime } from "../core/runtime/runtime.ts";
import type { View } from "../core/scene/view.ts";
import { playCharacterAnimation, type AnimationHandle } from "./animation/player.ts";
import { animationFor } from "./animation/select.ts";

export type ActorAnimator = {
  /** Ansicht, die gerade zu sehen ist: Name und Gruppe `view-<ansicht>` der eingebetteten Figur. */
  setView(view: View, group: Element): void;
  /** Zustand aus dem Kern. Erst danach läuft eine Animation. */
  setActivity(activity: ActorActivity): void;
  /** Stoppt die Animation und stellt die Ruhepose her, bis zum nächsten `setActivity`. */
  stop(): void;
};

type Playing = { name: string; group: Element; handle: AnimationHandle };

/** Animator für eine Figur im Raum, `undefined` für Gegenstände. */
export function animatorOf(kind: "character" | "item", outer: Element, character: CharacterEntry | undefined): ActorAnimator | undefined {
  return kind === "character" && character ? actorAnimator(outer, character) : undefined;
}

/** `outer`: Gruppe mit `data-actor`. Sie trägt `data-animation` mit dem Namen der laufenden Animation. */
export function actorAnimator(outer: Element, character: CharacterEntry): ActorAnimator {
  let shown: { view: View; group: Element } | undefined;
  let activity: ActorActivity | undefined;
  let playing: Playing | undefined;

  const halt = () => {
    playing?.handle.stop();
    playing = undefined;
    outer.removeAttribute("data-animation");
  };
  const play = (view: View, group: Element, name: string) => {
    const animation = character.animations?.[name];
    if (!animation) return;
    playing = { name, group, handle: playCharacterAnimation(group, animation, view, character.def.pivots) };
    outer.setAttribute("data-animation", name);
  };
  const refresh = () => {
    const name = shown && activity && animationFor(character.animations, activity, shown.view);
    if (playing?.name === name && playing?.group === shown?.group) return;
    halt();
    if (shown && name) play(shown.view, shown.group, name);
  };

  return {
    setView(view, group) {
      shown = { view, group };
      refresh();
    },
    setActivity(next) {
      activity = next;
      refresh();
    },
    stop() {
      activity = undefined;
      halt();
    },
  };
}

/**
 * Startet je Figur die Animation ihres aktuellen Zustands und folgt danach `actorActivityChanged`. Die Rückgabe meldet
 * ab und stoppt alle Animationen, z. B. wenn der Raum neu gebunden wird.
 */
export function bindAnimations(animators: ReadonlyMap<string, ActorAnimator>, runtime: Runtime): () => void {
  const off = runtime.events.on("actorActivityChanged", (e) => animators.get(e.actor)?.setActivity(e.activity));
  for (const [actor, animator] of animators) animator.setActivity(actorActivity(runtime.state, actor));
  return () => {
    off();
    for (const animator of animators.values()) animator.stop();
  };
}
