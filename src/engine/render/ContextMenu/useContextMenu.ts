// Zustand des Kontextmenüs in der Darstellung (FA-E-06, Engine-Konzept: Eingabe und Kontextmenü). Nur, ob und wo das
// Menü offen ist. Was darin steht, sagt der Kern (`menuFor`, `itemPicks`), die Auswahl geht als Befehl an den Kern:
// ein Verb als `interact`, ein Gegenstand aus „Gegenstand benutzen …“ bzw. „Geben …“ als `useItem` (FA-E-14).
import { useCallback, useEffect, useState, type MouseEvent } from "react";
import type { InventoryMenuEntry } from "../../core/interaction/items/itemMenu.ts";
import { menuFor, type MenuEntry } from "../../core/interaction/menu.ts";
import type { Command } from "../../core/runtime/commands.ts";
import type { Runtime } from "../../core/runtime/runtime.ts";
import { rightClickAction } from "../input/rightClick.ts";
import { targetAt } from "../input/targetAt.ts";
import { iconPicks, type IconPick } from "../ItemIcon/index.ts";

/** Ein Eintrag im Menü: Verb oder Gegenstands-Eintrag eines Ziels, Eintrag des Inventar-Menüs oder ein Gegenstand zur Auswahl */
export type MenuChoice = MenuEntry | InventoryMenuEntry | IconPick;

/** Offenes Menü mit Bildschirmposition des Rechtsklicks. `target` ist die Ziel-ID, im Inventar die Gegenstands-ID. */
export type OpenMenu = { target: string; title: string; entries: MenuChoice[]; x: number; y: number };

export type ContextMenuState = {
  menu: OpenMenu | undefined;
  /**
   * Rechtsklick in den Raum: unterdrückt das Browser-Menü, öffnet das Menü des getroffenen Ziels oder schließt es.
   * Während eines Sprechtexts oder einer Zwischensequenz schickt er stattdessen `skip` (FA-E-18, FA-E-20), wie der
   * Linksklick. Solange sonst ein Skript läuft (z. B. ein Dialog, FA-E-19) und nach dem Spielende (FA-E-22) schickt er
   * nichts und öffnet nichts (`rightClickAction`).
   */
  open(event: MouseEvent): void;
  close(): void;
  /**
   * Ein Verb schickt `interact` und schließt. „Gegenstand benutzen …“ bzw. „Geben …“ zeigt im selben Menü die
   * Gegenstände des Inventars, die Wahl schickt `useItem` (FA-E-14). Nach dem Spielende schickt nichts mehr etwas.
   */
  select(entry: MenuChoice): void;
};

/** Menü mit der Gegenstands-Auswahl statt der Einträge. Ohne Gegenstände oder nach dem Spielende keins. */
export function withPicks(runtime: Runtime | undefined, menu: OpenMenu | undefined, except?: string): OpenMenu | undefined {
  if (!runtime || !menu || runtime.state.ended) return undefined;
  const picks = iconPicks(runtime, except);
  return picks.length > 0 ? { ...menu, entries: picks } : undefined;
}

/** Befehl für einen Eintrag im Menü des Ziels `target`, `undefined` für Einträge ohne Befehl. */
function commandFor(target: string, entry: MenuChoice): Command | undefined {
  if (entry.kind === "verb") return { type: "interact", target, verb: entry.verb };
  if (entry.kind === "pick") return { type: "useItem", item: entry.item, target };
  return undefined;
}

export function useContextMenu(runtime: Runtime | undefined): ContextMenuState {
  const [menu, setMenu] = useState<OpenMenu>();
  const close = useCallback(() => setMenu(undefined), []);

  // Raumwechsel, Spielende, ein Dialog (FA-E-19) und eine Zwischensequenz (FA-E-20) schließen das Menü.
  useEffect(() => runtime?.events.on("roomEntered", close), [runtime, close]);
  useEffect(() => runtime?.events.on("gameEnded", close), [runtime, close]);
  useEffect(() => runtime?.events.on("dialogOpened", close), [runtime, close]);
  useEffect(() => runtime?.events.on("bookOpened", close), [runtime, close]);
  useEffect(() => runtime?.events.on("boardOpened", close), [runtime, close]);
  useEffect(() => runtime?.events.on("timingOpened", close), [runtime, close]);
  useEffect(() => runtime?.events.on("cutsceneStarted", close), [runtime, close]);

  const open = useCallback(
    (event: MouseEvent) => {
      event.preventDefault();
      const action = rightClickAction(runtime);
      if (action === "skip") runtime?.dispatch({ type: "skip" });
      const target = action === "menu" ? targetAt(event.target) : undefined;
      const found = runtime && target !== undefined ? menuFor(runtime.content, runtime.state, target) : undefined;
      setMenu(found && { ...found, x: event.clientX, y: event.clientY });
    },
    [runtime],
  );

  const select = useCallback(
    (entry: MenuChoice) => {
      if (entry.kind === "item") return setMenu(withPicks(runtime, menu));
      setMenu(undefined);
      const command = menu && commandFor(menu.target, entry);
      // `command.busy` (ein Skript läuft) ist kein Fehler für den Spieler, die Auswahl verfällt still.
      if (runtime && !runtime.state.ended && command) runtime.dispatch(command);
    },
    [runtime, menu],
  );

  return { menu, open, close, select };
}
