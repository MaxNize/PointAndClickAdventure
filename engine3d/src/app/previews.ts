// Zeichnet Räume, die das Aufwärmen fertig übersetzt hat, einmal durch die volle Bildkette, damit auch Effekte, Schatten und der
// spiegelnde Boden ihre Programme bauen. Niemand sieht das: Das eigentliche Bild folgt sofort und rechnet alles neu (render/unseen.ts).
import type { WebGPURenderer } from "three/webgpu";
import { drawUnseen } from "../render/unseen.ts";
import type { Stage } from "../world/stage.ts";
import { timed } from "../world/steps.ts";

type Wish = { room: string; done(): void; fail(e: unknown): void };
export type Previews = {
  /** Erfüllt, sobald der Raum einmal gezeichnet ist. Scheitert das, wird es abgelehnt, und das Aufwärmen geht weiter. */
  reveal(room: string): Promise<void>;
  /** Zeichnet alle gewünschten Räume. Wirft nie: Ein Fehler dabei darf das laufende Bild nicht aufhalten. */
  run(): void;
};

/** Einmal je Bild `run`, ganz am Anfang, bevor sich etwas bewegt. `draw`: ein ganzes Bild. `refresh`: gleicht die Figuren an die gezeigten Räume an. */
export function createPreviews({ renderer, stage, refresh, draw }: { renderer: WebGPURenderer; stage: Pick<Stage, "rooms" | "show">; refresh(): void; draw(): void }): Previews {
  const wishes: Wish[] = [];
  const preview = (room: string) => {
    const shown = [...stage.rooms.values()].filter((r) => r.group.visible).map((r) => r.id);
    stage.show([...shown, room], { all: true });
    try { refresh(); drawUnseen(renderer, draw); } finally { stage.show(shown); refresh(); }
  };
  return {
    reveal: (room) => new Promise((done, fail) => wishes.push({ room, done, fail })),
    run() { for (const { room, done, fail } of wishes.splice(0)) try { timed(`${room}: zeigen`, () => preview(room)); done(); } catch (e) { fail(e); } },
  };
}
