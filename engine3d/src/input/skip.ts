// Klick, Leertaste oder Rechtsklick, solange der Kern etwas überspringen kann. In einer Sequenz ohne Knöpfe (`ui: false` in szenen.json)
// braucht es zwei davon (twice.ts). Kern und Sätze in Gesprächen bleiben, wie sie sind.
import type { Runtime } from "@engine/core/runtime/runtime.ts";
import { createTwice, GAP_SEC, HINT_SEC, SKIP_TEXT } from "./twice.ts";

/** Setzt der Szenenspieler (features/director/scenes/player.ts) */
const guarded = ({ state }: Runtime) => state.cutscenes.length > 0 && globalThis.document?.documentElement?.hasAttribute?.("data-scene-no-ui") === true;

function createGuard(runtime: Runtime) {
  const twice = createTwice();
  let hint: HTMLElement | undefined, timers: ReturnType<typeof setTimeout>[] = [];
  const clear = () => { timers.forEach(clearTimeout); hint?.remove(); hint = undefined; twice.reset(); };
  runtime.events.on("cutsceneEnded", clear);
  return () => {
    if (twice.press()) return void runtime.dispatch({ type: "skip" });
    if (hint) return; // Doppelklick
    hint = document.createElement("p");
    hint.className = "skip-hint";
    hint.textContent = SKIP_TEXT;
    hint.setAttribute("role", "status");
    document.body.append(hint);
    timers = [setTimeout(() => twice.update(GAP_SEC), GAP_SEC * 1000), setTimeout(clear, HINT_SEC * 1000)];
  };
}
const guards = new WeakMap<Runtime, () => void>();

export function skip(runtime: Runtime): void {
  if (!guarded(runtime)) return void runtime.dispatch({ type: "skip" });
  const guard = guards.get(runtime) ?? createGuard(runtime);
  guards.set(runtime, guard);
  guard();
}
