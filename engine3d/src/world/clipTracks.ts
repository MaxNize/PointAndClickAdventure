// Spuren der Clips einer Figur. Jeder Clip hat eine, ein zweiter Durchgang bekommt eine eigene, solange der erste noch ausblendet.
import type { AnimationAction, AnimationClip, AnimationMixer } from "three";

type Tracks = { mixer: AnimationMixer; actions: Map<string, AnimationAction>; /** Gewicht je Spur */ weights: Map<string, number> };

/**
 * Spur, auf der `clip` ab jetzt läuft. `fresh`: Er beginnt neu, auch wenn er noch ausblendet. Der Rest gibt dann seinen
 * Namen frei und blendet als „name~“ weiter aus. Sonst liefe er an seiner alten Stelle weiter.
 */
export function trackFor({ mixer, actions, weights }: Tracks, clip: AnimationClip, fresh = false): AnimationAction {
  const { name } = clip, old = actions.get(name), weight = weights.get(name);
  if (old && !(fresh && weight)) return old;
  const rest = `${name}~`, track = (old && actions.get(rest)) ?? mixer.clipAction(old ? clip.clone() : clip);
  if (old && weight) { track.stop(); actions.set(rest, old); weights.set(rest, weight); weights.delete(name); }
  actions.set(name, track);
  return track;
}
