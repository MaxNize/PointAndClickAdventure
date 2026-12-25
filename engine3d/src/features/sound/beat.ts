// Der Takt eines Klangs mit `at`: eine Phase des Raums, eine Clip-Schleife in ihm oder der Clip einer Figur. Heißt die Phase
// wie ein Clip, den eine Figur des Raums kennt (`wischen-ruhig`), klingt es, solange sie ihn zeigt, und dort, wo sie steht.
import type { Vector3 } from "three/webgpu";
import type { WorldContext } from "../../world/context.ts";
import type { StageRoom } from "../../world/stage.ts";
import { turnsOf } from "./cues.ts";

export type Beat = { turns: number; at?: Vector3 };
/** `undefined`: Der Clip gehört einer Figur, die gerade etwas anderes tut oder nicht zu sehen ist. */
export function beatOf(room: Pick<StageRoom, "id" | "def" | "world" | "drives">, phase: string, actor: WorldContext["actor"]): Beat | undefined {
  let known = false;
  for (const { character } of room.def.characters ?? []) {
    const figure = actor(`figur-${character}`, room.id), clip = figure?.clipAt?.(phase);
    if (!figure || !clip) continue;
    known = true;
    if (clip.on && figure.root.visible) return { turns: (clip.time * room.world.phases[phase]!.rpm) / 60, at: figure.root.position };
  }
  return known ? undefined : { turns: turnsOf(room, phase) };
}
