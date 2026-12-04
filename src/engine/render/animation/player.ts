// Keyframe-Player (FA-DEV-15): spielt Keyframes mit GSAP auf benannte Teile (`data-part`) ab. Genutzt von der
// Figuren-Vorschau, der Figurenanimation (FA-E-12, render/actorAnimation.ts) und den Raumanimationen (FA-E-24,
// render/roomAnimation.ts).
// GSAP treibt nur die Zeit (Kurven, Schleife, Verzögerung) und tweent je Spur ein Pose-Objekt. Das transform schreibt
// timeline.ts, damit der Drehpunkt in Figur- bzw. Raumkoordinaten gilt, egal wie die Figur eingebettet ist.
import gsap from "gsap";
import type { Animation, Character, Keyframe, Point, RoomAnimation } from "../../core/schema/index.ts";
import type { View } from "../../core/scene/view.ts";
import { composeOpacity, composeTransform, trackTimeline, type Pose, type TrackTimeline } from "./timeline.ts";

/** Spur für ein Teil. `pivot`: Drehpunkt für rotate und scale im Koordinatensystem des Elternelements des Teils. */
export type PartTrack = { part: string; keyframes: readonly Keyframe[]; pivot?: Point };
/** `duration`: Länge eines Durchlaufs in Sekunden. `delay`: Verzögerung in Sekunden, nur vor dem ersten Durchlauf. */
export type PlayOptions = { duration: number; loop: boolean; delay?: number };
/** `missingParts`: Teile aus den Spuren, die es unter `root` nicht gibt. `stop()` stellt die Ruhepose wieder her. */
export type AnimationHandle = { readonly missingParts: readonly string[]; stop(): void };

type Target = { el: Element; pose: Pose; timeline: TrackTimeline; pivot?: Point; rest: { transform: string | null; opacity: string | null } };

const actorOf = (el: Element) => el.closest("[data-actor]");

/** Erstes Teil mit dem Namen unter `root`, das zur selben Figur gehört wie `root` (im Raum: zu keiner Figur). */
export function findPart(root: Element, part: string): Element | undefined {
  const owner = actorOf(root);
  return [...root.querySelectorAll(`[data-part="${part}"]`)].find((el) => actorOf(el) === owner);
}

function setOrRemove(el: Element, name: string, value: string | null) {
  if (value === null || value === "") el.removeAttribute(name);
  else el.setAttribute(name, value);
}

function apply(t: Target) {
  setOrRemove(t.el, "transform", composeTransform(t.pose, t.pivot, t.rest.transform));
  setOrRemove(t.el, "opacity", composeOpacity(t.pose, t.rest.opacity));
}

function restore(t: Target) {
  setOrRemove(t.el, "transform", t.rest.transform);
  setOrRemove(t.el, "opacity", t.rest.opacity);
}

function targetOf(el: Element, track: PartTrack): Target {
  const timeline = trackTimeline(track.keyframes);
  const rest = { transform: el.getAttribute("transform"), opacity: el.getAttribute("opacity") };
  return { el, pose: { ...timeline.start }, timeline, pivot: track.pivot, rest };
}

/**
 * Pausierte GSAP-Zeitleiste, die die Pose-Objekte tweent. Ein Durchlauf dauert genau `duration`. Ohne DOM, deshalb
 * in Node testbar (timeline.test.mjs).
 */
export function buildTimeline(tracks: readonly { pose: Pose; timeline: TrackTimeline }[], options: PlayOptions): gsap.core.Timeline {
  const tl = gsap.timeline({ paused: true, repeat: options.loop ? -1 : 0, delay: options.delay ?? 0 });
  for (const { pose, timeline } of tracks) {
    tl.set(pose, { ...timeline.start }, 0);
    for (const s of timeline.segments)
      tl.fromTo(pose, { [s.prop]: s.from }, { [s.prop]: s.to, duration: s.duration, ease: s.ease, immediateRender: false }, s.at);
  }
  tl.set({}, {}, options.duration);
  return tl;
}

/**
 * Spielt Spuren auf Teile unter `root` ab. Ein Durchlauf dauert genau `duration`, auch wenn der letzte Keyframe früher
 * liegt. Je Teil darf nur eine Animation gleichzeitig laufen: vor dem Wechsel `stop()` der alten aufrufen.
 */
export function playTracks(root: Element, tracks: readonly PartTrack[], options: PlayOptions): AnimationHandle {
  const targets: Target[] = [];
  const missingParts: string[] = [];
  for (const track of tracks) {
    const el = findPart(root, track.part);
    if (el) targets.push(targetOf(el, track));
    else missingParts.push(track.part);
  }
  const tl = buildTimeline(targets, options);
  tl.eventCallback("onUpdate", () => targets.forEach(apply));
  // Mit `delay` (Raumanimation, z. B. versetzte Blasen): `play(0)` würde die Verzögerung überspringen.
  tl.restart(true);
  return {
    missingParts,
    stop: () => {
      tl.kill();
      targets.forEach(restore);
    },
  };
}

/** Figurenanimation einer Ansicht. `viewGroup`: die Gruppe `view-<ansicht>` der eingebetteten Figur. */
export function playCharacterAnimation(
  viewGroup: Element,
  animation: Animation,
  view: View,
  pivots: Character["pivots"],
): AnimationHandle {
  const tracks = (animation.views[view]?.tracks ?? []).map((t) => ({ ...t, pivot: pivots[view][t.part] }));
  return playTracks(viewGroup, tracks, { duration: animation.duration, loop: animation.loop });
}

/** Raumanimation in Schleife. `roomRoot`: das Raum-SVG. Drehpunkt ist `origin` in Raumkoordinaten. */
export function playRoomAnimation(roomRoot: Element, animation: RoomAnimation): AnimationHandle {
  const track = { part: animation.part, keyframes: animation.keyframes, pivot: animation.origin };
  return playTracks(roomRoot, [track], { duration: animation.duration, loop: true, delay: animation.delay });
}
