// Kontextmenü über der 3D-Szene. Gleiche Regeln wie `useContextMenu` der Engine, nur das Ziel kommt aus `pickAt` statt
// aus dem DOM. Der Vergleich mit dem Original steht in e2e/rules.
import { useCallback, useEffect, useState, type MouseEvent } from "react";
import { menuFor } from "@engine/core/interaction/menu.ts";
import type { Command } from "@engine/core/runtime/commands.ts";
import { withPicks, type ContextMenuState, type MenuChoice, type OpenMenu } from "@engine/render/ContextMenu/index.ts";
import { rightClickAction } from "@engine/render/input/rightClick.ts";
import type { RuntimeHost } from "../app/runtimeHost.ts";
import type { PickAt } from "../input/pick.ts";
import { endSpeech } from "../input/sequence.ts";

function commandFor(target: string, entry: MenuChoice): Command | undefined {
  if (entry.kind === "verb") return { type: "interact", target, verb: entry.verb };
  if (entry.kind === "pick") return { type: "useItem", item: entry.item, target };
  return undefined;
}

/** `onHeldClick`: Rechtsklick, während die Uhr steht (Türfahrt). Er öffnet nichts. */
export function useContextMenu3D(host: RuntimeHost, pickAt: PickAt, onHeldClick?: () => void): ContextMenuState {
  const { runtime } = host;
  const [menu, setMenu] = useState<OpenMenu>();
  const close = useCallback(() => setMenu(undefined), []);

  useEffect(() => {
    const offs = (["roomEntered", "gameEnded", "dialogOpened", "cutsceneStarted", "bookOpened", "boardOpened", "timingOpened"] as const).map((type) => runtime.events.on(type, close));
    return () => offs.forEach((off) => off());
  }, [runtime, close]);

  const open = useCallback((event: MouseEvent) => {
    event.preventDefault();
    if (host.held) return onHeldClick?.();
    const action = rightClickAction(runtime);
    if (action === "skip") endSpeech(runtime);
    const target = action === "menu" ? pickAt(event.clientX, event.clientY)?.target : undefined;
    const found = target === undefined ? undefined : menuFor(runtime.content, runtime.state, target);
    setMenu(found && { ...found, x: event.clientX, y: event.clientY });
  }, [host, runtime, pickAt, onHeldClick]);

  const select = useCallback((entry: MenuChoice) => {
    if (entry.kind === "item") return setMenu(withPicks(runtime, menu));
    setMenu(undefined);
    const command = menu && commandFor(menu.target, entry);
    if (!runtime.state.ended && command) runtime.dispatch(command);
  }, [runtime, menu]);

  return { menu, open, close, select };
}
