// Raumanimationen (FA-E-24, Asset-Vertrag: Raum, Raumanimation). Jede Animation aus `animations` in room.json läuft in
// Schleife, solange ihr Teil sichtbar ist (FA-E-23). Wird das Teil ausgeblendet, stoppt sie und das Teil steht in der
// Ruhepose. Wird es wieder eingeblendet, beginnt sie von vorn. Welche laufen, entscheidet der Kern (runningAnimations).
// Abgespielt wird mit dem Keyframe-Player (FA-DEV-15), wie die Figurenanimation (FA-E-12).
import type { Runtime } from "../core/runtime/runtime.ts";
import { runningAnimations } from "../core/scene/parts.ts";
import type { Room, RoomAnimation } from "../core/schema/index.ts";
import type { WorldState } from "../core/state/conditions.ts";
import { findPart, playRoomAnimation, type AnimationHandle } from "./animation/player.ts";

/** Attribut am Teil, solange seine Animation läuft. Wert: Stelle in room.json, z. B. `animations.0`. */
export const ANIMATION_ATTR = "data-animation";

/** Startet die Animation mit dem Index `index` in `animations`. Die Rückgabe stoppt sie. */
export type StartAnimation = (animation: RoomAnimation, index: number) => AnimationHandle;

export type RoomAnimations = {
  /** Lässt genau die Animationen laufen, deren Teil bei `state` sichtbar ist. Laufende laufen ungestört weiter. */
  sync(state: WorldState): void;
  /** Stoppt alle, z. B. beim Lösen des Raums. */
  stopAll(): void;
};

/** Animationen des Raums `room`, gestartet über `start`. */
export function roomAnimations(room: Pick<Room, "parts" | "animations">, start: StartAnimation): RoomAnimations {
  const playing = new Map<number, AnimationHandle>();
  const stop = (index: number) => {
    playing.get(index)?.stop();
    playing.delete(index);
  };
  return {
    sync(state) {
      const wanted = new Set(runningAnimations(room, state));
      for (const index of [...playing.keys()]) if (!wanted.has(index)) stop(index);
      for (const index of wanted) if (!playing.has(index)) playing.set(index, start(room.animations![index]!, index));
    },
    stopAll: () => [...playing.keys()].forEach(stop),
  };
}

/** Start im Raum-SVG `root`: Keyframe-Player, dazu `data-animation` am Teil, solange die Animation läuft. */
export function startInRoom(root: Element): StartAnimation {
  return (animation, index) => {
    const handle = playRoomAnimation(root, animation);
    const el = findPart(root, animation.part);
    el?.setAttribute(ANIMATION_ATTR, `animations.${index}`);
    return {
      missingParts: handle.missingParts,
      stop: () => {
        handle.stop();
        el?.removeAttribute(ANIMATION_ATTR);
      },
    };
  };
}

/** Übernimmt den Stand der Laufzeit und folgt danach `partVisibilityChanged`. Die Rückgabe meldet ab und stoppt alle. */
export function bindRoomAnimations(animations: RoomAnimations, runtime: Runtime): () => void {
  animations.sync(runtime.state);
  const off = runtime.events.on("partVisibilityChanged", () => animations.sync(runtime.state));
  return () => {
    off();
    animations.stopAll();
  };
}
