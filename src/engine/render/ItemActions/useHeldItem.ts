// Gegenstand „in der Hand“ (FA-E-14, Inventar-Menü „Benutzen mit …“). Solange ein Gegenstand in der Hand ist, schickt
// der nächste Linksklick in den Raum `useItem` auf das getroffene Ziel (`heldClickCommand` im Kern). Ein Klick ins
// Leere, Escape, ein Rechtsklick, ein Raumwechsel, ein Dialog, eine Zwischensequenz (FA-E-20), das Spielende oder der Verlust des Gegenstands lassen
// ihn los. Nur Darstellungszustand: welcher Gegenstand markiert ist. Der Kern kennt keine Hand.
import { useCallback, useEffect, useState } from "react";
import { heldClickCommand } from "../../core/interaction/items/itemMenu.ts";
import type { Runtime } from "../../core/runtime/runtime.ts";
import { leftClickAction } from "../input/rightClick.ts";
import { targetAt } from "../input/targetAt.ts";

export type HeldItem = {
  /** Gegenstands-ID in der Hand oder `undefined` */
  held: string | undefined;
  hold(item: string): void;
  cancel(): void;
};

/**
 * Linksklick mit `held` in der Hand. Während eines Sprechtexts oder einer Zwischensequenz bleibt der Gegenstand in der
 * Hand, der Klick schickt wie sonst `skip` (bindRoom, dieselbe Regel `leftClickAction`). Sonst ist die Hand danach leer. Ein Klick in den Raum läuft nicht weiter zu `bindRoom`,
 * die Figur läuft also nicht zum Klickpunkt. Nach dem Spielende geht kein Befehl mehr raus.
 */
function clickWhileHeld(runtime: Runtime, held: string, event: MouseEvent, cancel: () => void) {
  if (leftClickAction(runtime) === "skip") return;
  cancel();
  const inRoom = event.target instanceof Element && event.target.closest("svg[data-room]") !== null;
  if (!inRoom) return;
  event.stopPropagation();
  const command = heldClickCommand(runtime.content, runtime.state, held, targetAt(event.target));
  // `command.busy` (ein Skript läuft) ist kein Fehler für den Spieler, der Klick verfällt still.
  if (command && !runtime.state.ended) runtime.dispatch(command);
}

export function useHeldItem(runtime: Runtime): HeldItem {
  const [held, setHeld] = useState<string>();
  const cancel = useCallback(() => setHeld(undefined), []);

  useEffect(() => runtime.events.on("roomEntered", cancel), [runtime, cancel]);
  useEffect(() => runtime.events.on("gameEnded", cancel), [runtime, cancel]);
  useEffect(() => runtime.events.on("dialogOpened", cancel), [runtime, cancel]);
  useEffect(() => runtime.events.on("bookOpened", cancel), [runtime, cancel]);
  useEffect(() => runtime.events.on("boardOpened", cancel), [runtime, cancel]);
  useEffect(() => runtime.events.on("timingOpened", cancel), [runtime, cancel]);
  useEffect(() => runtime.events.on("cutsceneStarted", cancel), [runtime, cancel]);
  useEffect(
    () => runtime.events.on("inventoryChanged", (e) => e.count === 0 && setHeld((h) => (h === e.item ? undefined : h))),
    [runtime],
  );

  useEffect(() => {
    if (held === undefined) return;
    // Erfassungsphase am Fenster: vor dem Klick-Handler des Raums (bindRoom) und vor React.
    const onClick = (event: MouseEvent) => clickWhileHeld(runtime, held, event, cancel);
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && cancel();
    window.addEventListener("click", onClick, true);
    window.addEventListener("keydown", onKey);
    window.addEventListener("contextmenu", cancel, true);
    return () => {
      window.removeEventListener("click", onClick, true);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("contextmenu", cancel, true);
    };
  }, [runtime, held, cancel]);

  return { held, hold: setHeld, cancel };
}
