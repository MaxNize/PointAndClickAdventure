// Nimmt einen Raum von der Bühne, in der einzigen Reihenfolge, die nichts verliert und nichts liegen lässt:
// 1. die Programme seines Platzes festhalten, solange alles noch steht, auch die der Pakete,
// 2. die Pakete lassen los, dann gehen Figuren und Gegenstände: Das Licht hat sie nach ihrem Kommen aufgenommen,
// 3. der Spiegelboden vergisst, was er ausblendet, denn darunter kann etwas aus diesem Raum sein,
// 4. der Raum selbst, danach die Listen von three, die ihn sonst festhielten, zuletzt die geladenen Dateien.
import type { WebGPURenderer } from "three/webgpu";
import { dropLastRead, dropRenderLists } from "../render/dropLists.ts";
import { createProgramKeeper, type ProgramKeeper } from "../render/keepPrograms.ts";
import type { Stage } from "./stageTypes.ts";

type Holder = { leave(room: string): void };
/** Wer außer der Bühne etwas von einem Raum hält. Im Spiel gibt es alle, Tests lassen weg, was sie nicht bauen. */
export type RoomHolders = { features?: Holder; actors?: Holder; floorMirror?: { forget(): void }; store?: { release(room: string): void } };
export type RoomExit = { readonly keeper: ProgramKeeper; /** Außerhalb eines Bildes aufrufen. Ist der Raum aktiv oder zu sehen, wirft es `stage.room-in-use`, bevor jemand etwas losgelassen hat. */ leave(room: string): void };

export function createRoomExit(stage: Stage, renderer: WebGPURenderer, { features, actors, floorMirror, store }: RoomHolders = {}): RoomExit {
  const keeper = createProgramKeeper(renderer);
  return {
    keeper,
    leave(room) {
      stage.checkFree(room);
      keeper.keep();
      features?.leave(room);
      actors?.leave(room);
      floorMirror?.forget();
      stage.remove(room);
      dropRenderLists(renderer);
      dropLastRead(renderer);
      store?.release(room);
    },
  };
}
