// Der Takt eines Klangs mit `at`: eine Phase des Raums, eine Clip-Schleife in ihm oder der Clip einer Figur. Heißt die Phase
// wie ein Clip, den eine Figur des Raums kennt (`wischen-ruhig`), klingt es, solange sie ihn zeigt, und dort, wo sie steht.
import type { Vector3 } from "three/webgpu";
import type { WorldContext } from "../../world/context.ts";
import type { StageRoom } from "../../world/stage.ts";
import { passed, turnsOf } from "./cues.ts";

/** Nennt der Raum den Clip für eine Figur? */
const isShown = ({ world }: Pick<StageRoom, "world">, phase: string) => Object.values(world.actors).some((a) => a.clips.some((c) => c.clip === phase));
/** So spät zählt ein Clip noch als gerade begonnen, s. Beim ersten Blick steht er schon ein Bild weit, sonst fehlte der Schlag am Anfang. */
const BEGUN = 0.1;
const startOf = (time: number, turns: number) => (time < BEGUN ? 0 : turns);
/** `from`: Stelle, ab der ein Takt zählt, den es im Bild davor nicht gab. `epoch`: Eine Phase, die springt, schlägt dazwischen nicht (drives.ts). */
export type Beat = { turns: number; from: number; at?: Vector3; epoch?: number };
/** `undefined`: Der Clip gehört einer Figur, die gerade etwas anderes tut, nicht zu sehen ist oder ihn nicht kann (Graukasten). */
export function beatOf(room: Pick<StageRoom, "id" | "def" | "world" | "drives">, phase: string, actor: WorldContext["actor"]): Beat | undefined {
  let known = isShown(room, phase);
  for (const { character } of room.def.characters ?? []) {
    const figure = actor(`figur-${character}`, room.id), clip = figure?.clipAt?.(phase);
    if (!figure || !clip) continue;
    known = true;
    const turns = (clip.time * room.world.phases[phase]!.rpm) / 60;
    if (clip.on && figure.root.visible) return { turns, from: startOf(clip.time, turns), at: figure.root.position };
  }
  if (known) return undefined;
  const turns = turnsOf(room, phase);
  return { turns, from: turns, epoch: room.drives.phase(phase).epoch };
}

/** Merkt sich je Klang den Stand vom Bild davor und sagt, ob sein Takt seitdem an einer der Stellen `at` vorbeikam. `fresh`: Dieses Bild zählt nicht. */
export function createBeatMemory() {
  const seen = new Map<string, Beat>();
  return (key: string, beat: Beat | undefined, at: readonly number[], fresh: boolean): boolean => {
    const last = seen.get(key);
    if (!beat) { seen.delete(key); return false; }
    seen.set(key, beat);
    if (fresh || (last && last.epoch !== beat.epoch)) return false;
    const before = last?.turns ?? beat.from;
    return at.some((mark) => passed(before, beat.turns, mark));
  };
}
