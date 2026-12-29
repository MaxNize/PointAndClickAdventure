// Wer mit der Tastatur ein Buch aufschlägt, ein Brett (FA-E-68) oder ein Zeitspiel öffnet (FA-E-63), steht nach dem Schließen wieder auf seinem Gegenstand oder Ziel im Raum (FA-E-78). Geht das
// Buch sofort auf, kann der Browser das nicht: Das Menü mit dem Fokus verschwindet im selben Bild. Für „Ansehen“ tut es items/ItemView.tsx.
import type { Command } from "@engine/core/runtime/commands.ts";
import type { RuntimeHost } from "../app/runtimeHost.ts";

type Page = Pick<Document, "activeElement" | "body" | "querySelector">;

const isOpen = ({ book, board, timing }: RuntimeHost["runtime"]["state"]) => !!(book || board || timing);

/** Knopf in ui/hover/TargetList.tsx, von dem dieser Befehl kam */
function buttonOf(command: Command): string | undefined {
  if (command.type === "read") return `[data-goal-item="${CSS.escape(command.item)}"]`;
  return command.type === "interact" || command.type === "useItem" ? `[data-goal="${CSS.escape(command.target)}"]` : undefined;
}

/** `frame`: nächstes Bild. Erst dann ist das Buch aus dem Dokument, vorher nimmt nichts dahinter den Fokus an. */
export function bindBookFocus({ runtime, onCommand }: RuntimeHost, page: Page = document, frame: (then: () => void) => void = requestAnimationFrame): () => void {
  let from: string | undefined;
  const offs = [
    ...(["bookOpened", "boardOpened", "timingOpened"] as const).map((type) => runtime.events.on(type, () => { from = undefined; })),
    // Kommt gleich nach `bookOpened`. Der Fokus liegt da noch auf dem Eintrag im Menü. Geht die Figur erst hin, ist noch kein Buch offen:
    // Dann hat das Ziel den Fokus längst wieder (ui/MenuFrame.tsx), und der Browser führt ihn selbst zurück.
    onCommand((command, { ok }) => {
      // Blättern, Legen, Drehen und Rufen kommen von keinem Knopf im Raum.
      const button = buttonOf(command);
      if (button !== undefined && ok && isOpen(runtime.state) && page.activeElement?.matches(":focus-visible")) from = button;
    }),
    ...(["bookClosed", "boardClosed", "timingClosed"] as const).map((type) => runtime.events.on(type, () => {
      const button = from;
      from = undefined;
      if (button !== undefined) frame(() => { if (page.activeElement === page.body) page.querySelector<HTMLElement>(button)?.focus(); });
    })),
  ];
  return () => offs.forEach((off) => off());
}
