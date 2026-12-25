// Welche Szene läuft, welche wartet (FA-E-41). Der Spielkern ist dem Bild voraus: Wechselt eine Sequenz den Raum, beginnt darin oft schon die
// nächste, während noch der alte Raum im Bild steht. Deshalb gibt es höchstens zwei: `now` zeigt das Bild, `next` läuft im Kern und wartet.
import type { WorldContext } from "../../../world/context.ts";
import type { Scene } from "../../../world/sceneSchema.ts";
import { createAnchors, type Anchors } from "./anchors.ts";

export type Part = {
  id: string; room: string; scene: Scene; anchors: Anchors;
  /** Beginn auf der Uhr des Kerns (ms) */ begin: number;
  /** Sekunden seit Beginn */ time(): number;
  /** Im Kern vorbei, `at` auf dessen Uhr (ms) */ over?: { at: number; skipped: boolean };
};
export type Turns = {
  readonly now: Part | undefined;
  readonly next: Part | undefined;
  /** `next` kommt ins Bild */
  advance(): void;
  /** `now` ist fertig */
  close(): void;
  /** Der Kern ist jetzt in `room`. Was in einem anderen Raum begann und nie zu sehen war, entfällt. */
  enter(room: string): void;
  dispose(): void;
};

export function createTurns({ host, stage }: Pick<WorldContext, "host" | "stage">): Turns {
  const { state, events } = host.runtime;
  let now: Part | undefined, next: Part | undefined;
  const drop = () => { next?.anchors.dispose(); next = undefined; };
  const close = () => { now?.anchors.dispose(); now = undefined; };
  const begin = (on: Scene["on"], id: string) => {
    const { room } = state, scene = stage.worlds.get(room)?.scenes?.[id], before = next ?? now;
    if (scene?.on !== on) return;
    // Im selben Raum läuft immer nur eine, das meldet auch die Prüfung (scene.nested).
    if (before && !before.over && before.room === room) return;
    drop();
    const start = host.clock, time = () => (host.clock - start) / 1000;
    next = { id, room, scene, begin: start, time, anchors: createAnchors(scene, host.runtime, stage.marks, time) };
  };
  const end = (on: Scene["on"], id: string, skipped: boolean) => {
    const part = [next, now].find((p) => p && !p.over && p.scene.on === on && p.id === id);
    if (part) part.over = { at: host.clock, skipped };
  };
  const offs = [
    events.on("cutsceneStarted", (e) => begin("cutscene", e.cutscene)), events.on("cutsceneEnded", (e) => end("cutscene", e.cutscene, e.skipped)),
    events.on("dialogOpened", (e) => begin("dialog", e.dialog)), events.on("dialogClosed", (e) => end("dialog", e.dialog, false)),
  ];
  return {
    get now() { return now; },
    get next() { return next; },
    advance() { close(); now = next; next = undefined; },
    close,
    enter(room) { if (next && next.room !== room) drop(); },
    dispose() { close(); drop(); for (const off of offs) off(); },
  };
}
