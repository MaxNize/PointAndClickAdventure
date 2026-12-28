// Stellen einer Umdrehung, die ein Effekt oder ein Klang trifft. `drives.ts` zählt sie und meldet `phaseHit`.
import type { Room3D } from "./schema.ts";

/** Stellen einer Umdrehung, an denen Funken stieben oder etwas schlägt. */
export function hitMarks(room: Room3D) {
  const emitters = Object.entries(room.emitters).flatMap(([name, e]) => (e.phase !== undefined && e.burst ? [{ channel: "emitters" as const, name, phase: e.phase, at: e.burst.at }] : []));
  const sounds = Object.entries(room.sounds).flatMap(([name, s]) => (s.at ?? []).map((at) => ({ channel: "sounds" as const, name, phase: s.phase!, at })));
  return [...emitters, ...sounds];
}
