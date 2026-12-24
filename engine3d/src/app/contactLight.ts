// Sagt der Bildkette, welches Licht gerade Kontaktschatten wirft: das Hauptlicht des aktiven Raums, wie es in diesem Bild
// ist. Es kann wandern, seine Farbe wechseln oder den Platz einer anderen Lampe überlassen (shared.ts, levels.ts), deshalb
// kommt alles aus den lebenden Lampen: Ort und Kegel aus `mainLight`, Stärke von ihrem Platz in der Lampenliste.
import { mainLight, mainLightRooms } from "../features/light/index.ts";
import type { Pipeline } from "../render/pipeline.ts";
import type { ContactSource } from "../render/contact.ts";
import type { Stage } from "../world/stage.ts";
import { dustBox } from "./lightShafts.ts";

const FADE_SEC = 0.3;

export function createContactLight(stage: Stage, pipeline: Pick<Pipeline, "controls" | "setContact">, rooms: readonly string[] = mainLightRooms()): (dtSec: number) => void {
  const { contactStrength } = pipeline.controls, full = contactStrength.value;
  let shown: string | undefined, level = 0;
  return (dt) => {
    const room = stage.active, first = shown === undefined;
    if (shown === room.id) { level = Math.min(1, level + dt / FADE_SEC); contactStrength.value = level * full; return; }
    // Erst aus, dann mit dem Licht des neuen Raums an. Beim Start (nichts zu sehen) sofort.
    level = first ? 1 : Math.max(0, level - dt / FADE_SEC);
    if (first || level === 0) {
      shown = room.id;
      let source: ContactSource | undefined;
      if (rooms.includes(room.id)) {
        const lamp = mainLight(room.id), glow = stage.lights(room.id).find((l) => l.name === lamp.name) ?? lamp;
        source = { lamp, glow, toWorld: room.group.matrixWorld, ...dustBox(room.world) };
      }
      pipeline.setContact(source);
      if (dt >= FADE_SEC) level = 1;
    }
    contactStrength.value = level * full;
  };
}
