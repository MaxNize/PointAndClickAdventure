// Was bedeutet der Zeiger gerade? Reine Entscheidung aus Spielstand, Hand und Ziel. Sie folgt den Klickregeln der Engine,
// damit der Zeiger nie etwas verspricht, was der Klick nicht hält, und verrät nur, was das Kontextmenü ohnehin zeigt.
import { itemName } from "@engine/core/interaction/items/held.ts";
import { findTarget } from "@engine/core/interaction/targets.ts";
import type { Runtime } from "@engine/core/runtime/runtime.ts";
import { leftClickAction } from "@engine/render/input/rightClick.ts";
import type { IconName } from "../icons.ts";

export type Aim = {
  cursor: IconName;
  /** Hervorgehobenes Ziel mit seinem Namen */
  target?: string;
  label?: string;
  /** Rechtsklick öffnet ein Menü */
  menu?: boolean;
};

/** Im Gespräch, am Brett (FA-E-68), im Zeitspiel (FA-E-63) und bei einem Epilog (FA-E-79) ist der Spieler dran, sonst wartet er. */
const busyCursor = ({ state }: Runtime): IconName => (state.dialog || state.board || state.epilog || state.timing ? "pointer" : "wait");

/** `clockHeld`: Türfahrt, ein Klick beschleunigt sie. `target`: aus `pickAt`, `overRoom` ist falsch neben dem Raum. */
export function aimAt(runtime: Runtime, { clockHeld, hand, target, overRoom }: { clockHeld: boolean; hand?: string | undefined; target?: string | undefined; overRoom: boolean }): Aim {
  const { content, state } = runtime;
  if (state.ended) return { cursor: "pointer" };
  if (clockHeld || leftClickAction(runtime) === "skip") return { cursor: "skip" };
  if (runtime.busy) return { cursor: busyCursor(runtime) };
  const found = target === undefined ? undefined : findTarget(content, state, target);
  if (!found) return { cursor: hand !== undefined || !overRoom ? "pointer" : "walk" };
  const { id, name, kind, verbs } = found;
  if (hand !== undefined) {
    const item = itemName(content, hand);
    return kind === "character" ? { cursor: "give", target: id, label: `${item} an ${name} geben` } : { cursor: "use", target: id, label: `${item} mit ${name} benutzen` };
  }
  const first = kind === "character" ? (["talk"] as const) : kind === "item" ? (["take", "use"] as const) : (["use", "open", "take"] as const);
  return { cursor: found.exit ? "exit" : first.find((v) => verbs[v]) ?? "look", target: id, label: name, menu: true };
}
