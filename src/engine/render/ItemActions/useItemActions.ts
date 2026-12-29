// Inventar-Menü (FA-E-14, FA-E-15, Engine-Konzept: Eingabe, Rechtsklick auf Gegenstand im Inventar): „Ansehen“ schickt
// `inspect`, „Lesen“ `read` (FA-E-78), „Kombinieren mit …“ zeigt im selben Menü die anderen Gegenstände, die Wahl schickt `combine`, „Benutzen
// mit …“ nimmt den Gegenstand in die Hand (`useHeldItem`). Einträge aus dem Kern (`inventoryMenu`, `itemPicks`).
import { useCallback, useEffect, useState, type MouseEvent } from "react";
import type { Command } from "../../core/runtime/commands.ts";
import type { Runtime } from "../../core/runtime/runtime.ts";
import { withPicks, type MenuChoice, type OpenMenu } from "../ContextMenu/index.ts";
import { inventoryRightClick } from "../input/rightClick.ts";

export type ItemActionsState = {
  menu: OpenMenu | undefined;
  /**
   * Rechtsklick auf einen Inventar-Eintrag, Regel wie im Raum (`rightClick.ts`): während eines Sprechtexts oder einer
   * Zwischensequenz `skip`, solange sonst ein Skript läuft (z. B. Dialog-Auswahl, FA-E-19) und nach dem Spielende nichts.
   */
  open(item: string, event: MouseEvent): void;
  close(): void;
  select(entry: MenuChoice): void;
};

function openMenu(runtime: Runtime, item: string, event: MouseEvent): OpenMenu | undefined {
  const { action, menu } = inventoryRightClick(runtime, item);
  if (action === "skip") runtime.dispatch({ type: "skip" });
  return menu && { target: item, title: menu.title, entries: menu.entries, x: event.clientX, y: event.clientY };
}

/** Befehl für einen Eintrag im Menü des Gegenstands `item`, `undefined` für Einträge ohne Befehl. */
function commandFor(item: string, entry: MenuChoice): Command | undefined {
  if (entry.kind === "pick") return { type: "combine", a: item, b: entry.item };
  if (entry.kind === "inventory" && (entry.action === "inspect" || entry.action === "read")) return { type: entry.action, item };
  return undefined;
}

const isAction = (entry: MenuChoice, action: string) => entry.kind === "inventory" && entry.action === action;

export function useItemActions(runtime: Runtime, hold: (item: string) => void): ItemActionsState {
  const [menu, setMenu] = useState<OpenMenu>();
  const close = useCallback(() => setMenu(undefined), []);

  // Raumwechsel, Spielende, ein Dialog (FA-E-19), eine Zwischensequenz (FA-E-20), ein Buch (FA-E-78) und ein Brett (FA-E-68) schließen das Menü.
  useEffect(() => runtime.events.on("roomEntered", close), [runtime, close]);
  useEffect(() => runtime.events.on("gameEnded", close), [runtime, close]);
  useEffect(() => runtime.events.on("dialogOpened", close), [runtime, close]);
  useEffect(() => runtime.events.on("cutsceneStarted", close), [runtime, close]);
  useEffect(() => runtime.events.on("bookOpened", close), [runtime, close]);
  useEffect(() => runtime.events.on("boardOpened", close), [runtime, close]);
  useEffect(() => runtime.events.on("timingOpened", close), [runtime, close]);

  const open = useCallback(
    (item: string, event: MouseEvent) => {
      event.preventDefault();
      setMenu(openMenu(runtime, item, event));
    },
    [runtime],
  );

  const select = useCallback(
    (entry: MenuChoice) => {
      if (isAction(entry, "combine")) return setMenu(withPicks(runtime, menu, menu?.target));
      setMenu(undefined);
      if (!menu || runtime.state.ended) return;
      if (isAction(entry, "hold")) return hold(menu.target);
      const command = commandFor(menu.target, entry);
      // `command.busy` (ein Skript läuft) ist kein Fehler für den Spieler, die Auswahl verfällt still.
      if (command) runtime.dispatch(command);
    },
    [runtime, menu, hold],
  );

  return { menu, open, close, select };
}
