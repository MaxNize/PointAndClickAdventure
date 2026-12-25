// Linksklick auf die Zeichenfläche → Befehl, `skip` oder nichts. Dieselben Regeln wie `bindRoom` der Engine, nur das Ziel
// kommt aus dem Raycaster. Rechtsklick: src/ui/useContextMenu3D.ts, Gegenstand in der Hand: src/ui/useHeldItem3D.ts.
import { clickCommand } from "@engine/core/interaction/menu.ts";
import { leftClickAction } from "@engine/render/input/rightClick.ts";
import type { RuntimeHost } from "../app/runtimeHost.ts";
import type { PickAt } from "./pick.ts";
import { endSpeech } from "./sequence.ts";

/** `onHeldClick`: Klick, während die Uhr steht (Türfahrt). Er erreicht den Kern nicht. */
export function bindInput(canvas: HTMLCanvasElement, host: RuntimeHost, pickAt: PickAt, onHeldClick?: () => void): () => void {
  const { runtime } = host;
  const onClick = (event: MouseEvent) => {
    if (event.button !== 0) return;
    if (host.held) return onHeldClick?.();
    const action = leftClickAction(runtime);
    if (action === "skip") return endSpeech(runtime);
    const pick = action === "command" ? pickAt(event.clientX, event.clientY) : undefined;
    if (pick) runtime.dispatch(clickCommand(runtime.content, runtime.state, pick.target, pick.point));
  };
  canvas.addEventListener("click", onClick);
  return () => canvas.removeEventListener("click", onClick);
}
