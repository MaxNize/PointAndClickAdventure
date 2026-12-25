// Nimmt einen Raum von der Bühne, in der einzigen Reihenfolge, die nichts verliert und nichts liegen lässt: erst die Programme
// seines Platzes festhalten, dann den Raum freigeben, dann die Zeichenlisten leeren, die ihn sonst festhielten.
import type { WebGPURenderer } from "three/webgpu";
import { dropLastRead, dropRenderLists } from "../render/dropLists.ts";
import { createProgramKeeper, type ProgramKeeper } from "../render/keepPrograms.ts";
import type { Stage } from "./stageTypes.ts";

export type RoomExit = { readonly keeper: ProgramKeeper; /** Außerhalb eines Bildes aufrufen. Der Raum darf weder aktiv noch zu sehen sein, die Pakete haben ihn vorher losgelassen. */ leave(room: string): void };

export function createRoomExit(stage: Stage, renderer: WebGPURenderer): RoomExit {
  const keeper = createProgramKeeper(renderer);
  return {
    keeper,
    leave(room) { keeper.keep(); stage.remove(room); dropRenderLists(renderer); dropLastRead(renderer); },
  };
}
