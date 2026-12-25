// Zeigt Räume, die das Aufwärmen fertig übersetzt hat, für ein Bild durch die volle Bildkette, damit auch Effekte, Schatten und der
// spiegelnde Boden ihre Programme bauen. Das Spiel übermalt das Bild sofort.
import type { Stage } from "../world/stage.ts";
import { timed } from "../world/steps.ts";

type Wish = { room: string; done(): void; fail(e: unknown): void };
export type Previews = {
  /** Erfüllt, sobald der Raum einmal gezeichnet ist. Scheitert das, wird es abgelehnt, und das Aufwärmen geht weiter. */
  reveal(room: string): Promise<void>;
  /** Zeichnet alle gewünschten Räume. Wirft nie: Ein Fehler dabei darf das laufende Bild nicht aufhalten. */
  run(): void;
};

/** `draw`: ein ganzes Bild. `refresh`: gleicht die Figuren an die gezeigten Räume an. */
export function createPreviews({ stage, refresh, draw }: { stage: Pick<Stage, "rooms" | "show">; refresh(): void; draw(): void }): Previews {
  const wishes: Wish[] = [];
  const preview = (room: string) => {
    const shown = [...stage.rooms.values()].filter((r) => r.group.visible).map((r) => r.id);
    stage.show([...shown, room], { all: true });
    try { refresh(); draw(); } finally { stage.show(shown); refresh(); }
  };
  return {
    reveal: (room) => new Promise((done, fail) => wishes.push({ room, done, fail })),
    run() { for (const { room, done, fail } of wishes.splice(0)) try { timed(`${room}: zeigen`, () => preview(room)); done(); } catch (e) { fail(e); } },
  };
}
