// Keyframes → Zeitleiste und Pose → SVG-transform (FA-DEV-15). Reine Funktionen ohne GSAP und DOM, damit sie in
// Node testbar sind. player.ts spielt das Ergebnis mit GSAP ab. Gilt für Figurenteile (animations.json) und Raumteile
// (room.json, `animations`), beide nutzen dasselbe Keyframe-Schema (core/schema/common.ts).
import type { Keyframe, Point } from "../../core/schema/index.ts";

export const PROPS = ["rotate", "x", "y", "scale", "scaleX", "scaleY", "opacity"] as const;
export type Prop = (typeof PROPS)[number];
/** Werte relativ zur Ruhepose (Asset-Vertrag: Figur, animations.json). */
export type Pose = Record<Prop, number>;

/** Ruhepose: keine Drehung, keine Verschiebung, Faktor 1, volle Deckkraft. */
export const REST: Readonly<Pose> = { rotate: 0, x: 0, y: 0, scale: 1, scaleX: 1, scaleY: 1, opacity: 1 };

/** GSAP-Namen der Kurven. Ohne `ease` ist der Übergang linear (GSAP selbst nähme sonst `power1.out`). */
export const GSAP_EASE: Record<NonNullable<Keyframe["ease"]>, string> = {
  linear: "none",
  in: "power1.in",
  out: "power1.out",
  inOut: "power1.inOut",
};

/** Übergang einer Eigenschaft vom einen Keyframe, der sie setzt, zum nächsten. `at` und `duration` in Sekunden. */
export type Segment = { prop: Prop; from: number; to: number; at: number; duration: number; ease: string };
/** `start`: Pose bei t = 0. `segments`: alle Übergänge, je Eigenschaft unabhängig. */
export type TrackTimeline = { start: Pose; segments: Segment[] };

function segmentsOf(prop: Prop, keys: readonly Keyframe[]): Segment[] {
  return keys.slice(1).map((to, i) => {
    const from = keys[i]!;
    return { prop, from: from[prop]!, to: to[prop]!, at: from.t, duration: to.t - from.t, ease: GSAP_EASE[to.ease ?? "linear"] };
  });
}

/**
 * Zeitleiste einer Spur. Jede Eigenschaft läuft nur zwischen den Keyframes, die sie setzen. Vor ihrem ersten Keyframe
 * hält sie dessen Wert, nach dem letzten dessen Wert. Ohne Keyframe bleibt sie in der Ruhepose. `ease` eines
 * Keyframes gilt für den Weg zu ihm hin.
 */
export function trackTimeline(keyframes: readonly Keyframe[]): TrackTimeline {
  const start: Pose = { ...REST };
  const segments: Segment[] = [];
  for (const prop of PROPS) {
    const keys = keyframes.filter((k) => k[prop] !== undefined);
    if (keys.length === 0) continue;
    start[prop] = keys[0]![prop]!;
    segments.push(...segmentsOf(prop, keys));
  }
  return { start, segments };
}

const num = (n: number) => String(Math.round(n * 1e4) / 1e4);

/**
 * Pose als SVG-transform. Drehung und Skalierung wirken um den Drehpunkt `pivot`, die Verschiebung danach. `scale`
 * wirkt auf beide Achsen und multipliziert sich mit `scaleX`/`scaleY`. Leer, wenn die Pose nichts verändert.
 * Koordinaten im System des Elternelements des Teils, also dort, wo auch der Drehpunkt steht.
 */
export function poseTransform(pose: Pose, pivot: Point = [0, 0]): string {
  const out: string[] = [];
  if (pose.x !== 0 || pose.y !== 0) out.push(`translate(${num(pose.x)} ${num(pose.y)})`);
  const sx = pose.scale * pose.scaleX;
  const sy = pose.scale * pose.scaleY;
  const scaled = sx !== 1 || sy !== 1;
  if (pose.rotate === 0 && !scaled) return out.join(" ");
  const [px, py] = pivot;
  out.push(`translate(${num(px)} ${num(py)})`);
  if (pose.rotate !== 0) out.push(`rotate(${num(pose.rotate)})`);
  if (scaled) out.push(`scale(${num(sx)} ${num(sy)})`);
  out.push(`translate(${num(-px)} ${num(-py)})`);
  return out.join(" ");
}

/** transform-Attribut aus Pose und Ruhepose: Die Pose wirkt nach dem transform, das schon in der Datei steht. */
export function composeTransform(pose: Pose, pivot: Point | undefined, rest: string | null): string {
  return [poseTransform(pose, pivot), rest ?? ""].filter(Boolean).join(" ");
}

/** opacity-Attribut: Faktor der Pose mal Deckkraft aus der Datei. `null`, wenn das Attribut entfallen kann. */
export function composeOpacity(pose: Pose, rest: string | null): string | null {
  const base = rest === null ? 1 : Number(rest);
  if (pose.opacity === 1) return rest;
  return num((Number.isFinite(base) ? base : 1) * pose.opacity);
}
