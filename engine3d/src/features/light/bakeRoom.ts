// Setzt die Lichtdatei eines Raums auf seinen Platz: Schichten auf die Grafikkarte, Werte an die Netze.
import type { WebGPURenderer } from "three/webgpu";
import { attachBaked } from "../../render/baked/attach.ts";
import { releaseLight } from "../../render/baked/lightFile.ts";
import type { LoadedLight } from "../../render/baked/loadLights.ts";
import { createMixer, type Mixer } from "../../render/baked/mixer.ts";
import type { ProbeRoom } from "../../render/baked/probes.ts";
import { seatLight } from "../../render/baked/seatLight.ts";
import { METERS_PER_UNIT } from "../../world/roomFrame.ts";
import { DEFAULT_OUTLINE } from "../../world/roomShape.ts";
import type { Stage, StageRoom } from "../../world/stage.ts";
import { dyeBaked } from "./palette.ts";
import type { RoomLight } from "./values.ts";

/** `releaseLight` hat die Datei beim ersten Besuch geleert. Vor allem anderen fragen: Der Raum bleibt sonst halb eingerichtet. */
export function checkFresh(room: string, { file }: LoadedLight): void {
  if (file.height > 0 && !file.words32.length && !file.data.color.length) throw new Error(`light.file-used: Die Lichtdatei von „${room}“ ist schon auf der Grafikkarte und leer. Kommt ein Raum wieder, braucht er eine frisch geladene in ctx.baked`);
}

/** Beim Gehen genügt `mixer.dispose()`. Die Materialien gehören dem Platz und behalten ihr gebackenes Licht (render/baked/attach.ts). */
export function bakeRoom(renderer: WebGPURenderer, stage: Stage, room: StageRoom, { file, stale }: LoadedLight, values: RoomLight): { mixer: Mixer; room: ProbeRoom; /** Färbt es nach einem Wechsel der Farbwelt neu */ dye(): void } {
  const { group, world: { frame } } = room, outline = (frame.outline ?? DEFAULT_OUTLINE).map(([x, z]) => [x * METERS_PER_UNIT, z * METERS_PER_UNIT] as const), seat = seatLight(stage.seat(room.id));
  seat.sit(file);
  const mixer = createMixer(renderer, file, seat, group.matrixWorld);
  try { attachBaked(room, file, seat.light, stale); } catch (e) { mixer.dispose(); throw e; }
  releaseLight(file);
  return { mixer, room: { file, mixer, group, outline }, dye: dyeBaked(values, mixer, file) };
}
