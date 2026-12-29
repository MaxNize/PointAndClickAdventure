// Geräusche als Text im Dunkeln (FA-E-73). `caption` in sounds.json sagt, was dort steht. Der Klang meldet hier, was er spielt und wo,
// und Captions.tsx zeichnet es darüber. Deshalb kommen Ton und Text immer vom selben Ort.
import { PLAYER } from "@engine/core/runtime/runtime.ts";
import { evalCondition } from "@engine/core/state/conditions.ts";
import type { Vector3 } from "three/webgpu";
import { actorState } from "../../../world/clips.ts";
import type { WorldContext } from "../../../world/context.ts";
import type { Room3D } from "../../../world/schema.ts";
import type { Cue } from "../cues.ts";
import { createHeard, type Heard } from "./heard.ts";

/** Steht in diesem Raum irgendein Geräusch als Text? */
export const hasCaptions = ({ sounds }: Pick<Room3D, "sounds">): boolean => Object.values(sounds).some((s) => s.caption !== undefined);

/** Was die Oberfläche zeichnen soll. Eine Bühne je Seite, deshalb genau ein Brett, wie `soundBoard`. */
export const captionBoard: { heard: readonly Heard[] } = { heard: [] };

export function createCaptions({ host, stage, events }: Pick<WorldContext, "host" | "stage" | "events">) {
  const heard = createHeard(({ when }) => when === undefined || evalCondition(when, actorState(host.runtime.state, stage.marks.names)));
  const show = () => { captionBoard.heard = heard.list; }, off = events.on("caughtUp", () => { heard.clear(); show(); });
  return {
    /** Die eigenen Schritte kennt man, sie stehen nie da. */
    hit(room: string, cue: Cue, at: Vector3 | undefined, who?: string) { if (who !== PLAYER) heard.hit(room, cue, at, who); },
    /** Der Ort wird nur gefragt, wenn der Text auch stehen kann: nicht in der Pause und nicht für den Raum nebenan. */
    loop(room: string, cue: Cue, at: () => Vector3) { if (room === stage.active.id && !host.held) heard.loop(room, cue, at); },
    update(dt: number) { heard.update(dt, stage.active.id, host.held); show(); },
    dispose() { off(); captionBoard.heard = []; },
  };
}
