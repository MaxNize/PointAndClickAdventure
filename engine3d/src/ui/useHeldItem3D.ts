// Gegenstand in der Hand über der 3D-Szene. Gleiche Abbruchregeln wie `useHeldItem` der Engine. „In den Raum“ heißt hier:
// auf die Zeichenfläche. Der Vergleich mit dem Original steht in e2e/rules.
import { useCallback, useEffect, useState } from "react";
import { heldClickCommand } from "@engine/core/interaction/items/itemMenu.ts";
import { leftClickAction } from "@engine/render/input/rightClick.ts";
import type { RuntimeHost } from "../app/runtimeHost.ts";
import type { PickAt } from "../input/pick.ts";

export type HeldItem = { held: string | undefined; hold(item: string): void; cancel(): void };

export function useHeldItem3D(host: RuntimeHost, pickAt: PickAt, canvas: HTMLCanvasElement): HeldItem {
  const { runtime } = host;
  const [held, setHeld] = useState<string>();
  const cancel = useCallback(() => setHeld(undefined), []);

  useEffect(() => {
    const offs = (["roomEntered", "gameEnded", "dialogOpened", "cutsceneStarted", "bookOpened", "boardOpened", "timingOpened"] as const).map((type) => runtime.events.on(type, cancel));
    offs.push(runtime.events.on("inventoryChanged", (e) => { if (e.count === 0) setHeld((h) => (h === e.item ? undefined : h)); }));
    return () => offs.forEach((off) => off());
  }, [runtime, cancel]);

  useEffect(() => {
    if (held === undefined) return;
    // Erfassungsphase am Fenster: vor bindInput auf der Zeichenfläche und vor React.
    const onClick = (event: MouseEvent) => {
      if (leftClickAction(runtime) === "skip") return;
      cancel();
      if (event.target !== canvas) return;
      event.stopPropagation();
      const command = heldClickCommand(runtime.content, runtime.state, held, pickAt(event.clientX, event.clientY)?.target);
      if (command && !runtime.state.ended) runtime.dispatch(command);
    };
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") cancel(); };
    window.addEventListener("click", onClick, true);
    window.addEventListener("keydown", onKey);
    window.addEventListener("contextmenu", cancel, true);
    return () => {
      window.removeEventListener("click", onClick, true);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("contextmenu", cancel, true);
    };
  }, [runtime, held, cancel, pickAt, canvas]);

  return { held, hold: setHeld, cancel };
}
