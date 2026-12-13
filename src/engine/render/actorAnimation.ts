// Figurenanimation im Raum (FA-E-12, Engine-Konzept: Zeitmodell). Jede Figur spielt die Animation ihres Zustands aus
// dem Kern (`idle`, `walk`, `talk`) in der Ansicht, die actorPose.ts gerade zeigt. Wechseln Zustand oder Ansicht, stoppt
// die alte Animation (Ruhepose) und die neue startet. Abgespielt wird mit dem Keyframe-Player (FA-DEV-15).
// Der Testraum (FA-DEV-19) kann eine Animation erzwingen (`force`), z. B. in Schleife. Das Spiel ruft `force` nie auf.
import type { CharacterEntry } from "../core/content/load.ts";
import type { ActorActivity } from "../core/runtime/activity.ts";
import { actorActivity, type Runtime } from "../core/runtime/runtime.ts";
import type { View } from "../core/scene/view.ts";
import { playCharacterAnimation, type AnimationHandle } from "./animation/player.ts";
import { chooseAnimation, type AnimationChoice, type ForcedAnimation } from "./animation/select.ts";

export type ActorAnimator = {
  /** Ansicht, die gerade zu sehen ist: Name und Gruppe `view-<ansicht>` der eingebetteten Figur. */
  setView(view: View, group: Element): void;
  /** Zustand aus dem Kern. Erst danach läuft eine Animation. */
  setActivity(activity: ActorActivity): void;
  /** Stoppt die Animation und stellt die Ruhepose her, bis zum nächsten `setActivity`. Eine erzwungene bleibt gemerkt. */
  stop(): void;
  /**
   * Erzwingt eine Animation vor dem Zustand aus dem Kern (Testraum, FA-DEV-19), auch über einen Wechsel der Ansicht.
   * `loop` (Vorgabe `true`) ersetzt `loop` aus animations.json. Fehlt ihr die gezeigte Ansicht, gilt `idle`.
   * `undefined` beendet sie, danach gilt wieder der Zustand. Solange erzwungen, trägt `outer` `data-animation-forced`.
   */
  force(name: string | undefined, options?: { loop?: boolean }): void;
};

type Playing = AnimationChoice & { group: Element; handle: AnimationHandle };

/** Läuft schon genau das? Ohne Animation gilt das nur, solange auch keine Ansicht gezeigt wird. */
function isPlaying(playing: Playing | undefined, choice: AnimationChoice | undefined, group: Element | undefined): boolean {
  if (!playing || !choice) return playing === undefined && choice === undefined && group === undefined;
  return playing.name === choice.name && playing.loop === choice.loop && playing.group === group;
}

/** Animator für eine Figur im Raum, `undefined` für Gegenstände. */
export function animatorOf(kind: "character" | "item", outer: Element, character: CharacterEntry | undefined): ActorAnimator | undefined {
  return kind === "character" && character ? actorAnimator(outer, character) : undefined;
}

/** `outer`: Gruppe mit `data-actor`. Sie trägt `data-animation` mit dem Namen der laufenden Animation. */
export function actorAnimator(outer: Element, character: CharacterEntry): ActorAnimator {
  let shown: { view: View; group: Element } | undefined;
  let activity: ActorActivity | undefined;
  let playing: Playing | undefined;
  let forced: ForcedAnimation | undefined;

  const halt = () => {
    playing?.handle.stop();
    playing = undefined;
    outer.removeAttribute("data-animation");
  };
  const play = (view: View, group: Element, { name, loop }: AnimationChoice) => {
    const file = character.animations?.[name];
    if (!file) return;
    const animation = loop === undefined ? file : { ...file, loop };
    playing = { name, loop, group, handle: playCharacterAnimation(group, animation, view, character.def.pivots) };
    outer.setAttribute("data-animation", name);
  };
  const refresh = () => {
    const choice = shown && activity ? chooseAnimation(character.animations, activity, shown.view, forced) : undefined;
    if (isPlaying(playing, choice, shown?.group)) return;
    halt();
    if (shown && choice) play(shown.view, shown.group, choice);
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
    force(name, options) {
      forced = name === undefined ? undefined : { name, loop: options?.loop ?? true };
      if (forced) outer.setAttribute("data-animation-forced", forced.name);
      else outer.removeAttribute("data-animation-forced");
      refresh();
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
