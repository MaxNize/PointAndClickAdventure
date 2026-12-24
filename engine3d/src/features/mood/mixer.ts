// Welche Bildstimmung gilt? Der Reihe nach: Grundstimmung des Raums, Regeln für das ganze Spiel, Antriebe des Raums. Reine
// Rechnung ohne Szene. Beim Wechsel des Raums blendet das Ergebnis über, auch wenn im neuen Raum schon alles am Ziel steht.
import { evalCondition, type WorldState } from "@engine/core/state/conditions.ts";
import { between, blend, gradingOf, mixMoods, type Grading } from "../../render/grade.ts";
import type { Effects } from "../../world/effects.ts";
import { createFlywheel } from "../../world/flywheel.ts";

export const FADE_SEC = 1.2;
const smooth = (x: number) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };

/** Werte aus `look.picture` des Raums, die für das ganze Bild gelten. Lichtbahnen und Dunst führt app/lightShafts.ts. */
export type Picture = { exposure: number; bloom: number; vignette: number; occlusion: number };
const KEYS = ["exposure", "bloom", "vignette", "occlusion"] as const;

export type MoodInput = { room: string; picture: Picture; /** Grundstimmung */ mood?: string | undefined; /** Anteile aus `drives.moods` */ drives: ReadonlyMap<string, number>; state: WorldState };

type Now = { grading: Grading; picture: Picture };
const blendPicture = (a: Picture, b: Picture, k: number): Picture => Object.fromEntries(KEYS.map((key) => [key, blend(a[key], b[key], k)])) as Picture;

export function createMoodMixer({ moods, rules }: Pick<Effects, "moods" | "rules">, report: (message: string) => void = console.error) {
  const gradings = new Map([...moods].map(([name, m]) => [name, gradingOf(m)])), told = new Set<string>();
  const ramps = rules.map((r) => createFlywheel(0, r.ms / 1000, (r.offMs ?? r.ms) / 1000));
  let time = 0, room: string | undefined, now: Now | undefined, from: Now | undefined, faded = 0;
  const layer = (name: string, share: number) => {
    const mood = gradings.get(name);
    if (!mood && !told.has(name)) { told.add(name); report(`mood.unknown: Die Stimmung „${name}“ gibt es nicht, das Bild bleibt, wie es ist. Es gibt: ${[...gradings.keys()].join(", ")}`); }
    return mood && share > 0 ? [{ mood, share }] : [];
  };
  return {
    update(dt: number, { room: next, picture, mood, drives, state }: MoodInput): Now {
      time += dt;
      const first = room === undefined;
      const grading = mixMoods([
        ...(mood === undefined ? [] : layer(mood, 1)),
        ...rules.flatMap((r, i) => { ramps[i]!.set(evalCondition(r.when, state), time, first); return layer(r.mood, smooth(ramps[i]!.level(time)) * (r.share ?? 1)); }),
        ...[...drives].flatMap(([name, share]) => layer(name, share)),
      ]), wanted: Now = { grading, picture };
      if (room !== next) { if (!first) { from = now; faded = 0; } room = next; }
      if (from) {
        faded += dt;
        const k = smooth(faded / FADE_SEC);
        now = k === 1 ? wanted : { grading: between(from.grading, grading, k), picture: blendPicture(from.picture, picture, k) };
        if (k === 1) from = undefined;
      } else now = wanted;
      return now;
    },
  };
}
