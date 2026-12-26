// Hält die Laufzeit des Kerns und ihre Uhr. Die Darstellung darf die Uhr anhalten (Fahrt durch die Tür), sonst ändert sie
// nichts am Spielstand. `runtime` ist die Laufzeit des Kerns, nur `dispatch` meldet zusätzlich jeden Befehl und führt die
// Spielfigur um andere herum (walkAround.ts). So bemerken Kamera, Figuren und Tests auch Befehle, die übernommene Teile der Engine selbst schicken.
import type { Command, CommandResult } from "@engine/core/runtime/commands.ts";
import type { Runtime } from "@engine/core/runtime/runtime.ts";
import { dispatchAround } from "./walkAround.ts";

export type CommandListener = (command: Command, result: CommandResult) => void;

export type RuntimeHost = {
  readonly runtime: Runtime;
  /** Spielzeit seit Beginn (ms), die der Kern wirklich bekommen hat. Danach laufen die Szenen, damit Bild und Ablauf gleich weit sind. */
  readonly clock: number;
  /**
   * Einmal je Bild. Solange jemand die Uhr hält, vergeht keine Spielzeit. Eine lange Zeit (Ruck, Tab im Hintergrund) bekommt der Kern
   * in Stücken, höchstens 10 s je Bild: Nach einer langen Pause geht das Spiel fast dort weiter, wo es stand. Hält unterwegs jemand
   * die Uhr an, etwa bei einem Raumwechsel, verfällt der Rest: Was dann beginnt, beginnt vorn.
   */
  frame(dtMs: number): void;
  /** Hält die Uhr an, bis die Rückgabe gerufen wird. Mehrere Gründe zugleich sind möglich. */
  hold(reason: string): () => void;
  /** Hält jemand mit diesem Grund die Uhr? */
  heldBy(reason: string): boolean;
  /** Steht die Uhr? Dann nimmt die Oberfläche keine Befehle an. */
  readonly held: boolean;
  /** Meldet Anhalten und Weiterlaufen. Passt zu `useSyncExternalStore`. */
  onHeld(listener: () => void): () => void;
  onCommand(listener: CommandListener): () => void;
};

/**
 * Längstes Stück (ms) und wie viele es höchstens werden, mehr Zeit verfällt. Bei 20 Bildern je Sekunde und mehr ist es immer eins.
 * Längere Stücke ließen den Kern dem Bild vorauslaufen: Was in einem Stück beginnt, bekommt dessen Rest schon.
 */
const PIECE = 50, PIECES = 200;

export function createRuntimeHost(core: Runtime): RuntimeHost {
  const holds = new Set<{ reason: string }>();
  let clock = 0;
  const heldListeners = new Set<() => void>();
  const commandListeners = new Set<CommandListener>();
  const runtime: Runtime = Object.create(core, {
    dispatch: {
      value(command: unknown) {
        const result = dispatchAround(core, command);
        for (const listener of [...commandListeners]) listener(command as Command, result);
        return result;
      },
    },
  }) as Runtime;
  const changed = () => { for (const listener of [...heldListeners]) listener(); };
  const on = <T>(set: Set<T>, listener: T) => { set.add(listener); return () => void set.delete(listener); };
  return {
    runtime,
    get clock() { return clock; },
    frame(dtMs) {
      const ms = Math.min(dtMs, PIECE * PIECES), count = Math.max(1, Math.ceil(ms / PIECE));
      for (let i = 0; i < count && !holds.size && !core.state.ended; i++) {
        clock += ms / count; // vor `tick`: Was darin beginnt, steht in diesem Bild bei 0
        core.tick(ms / count);
      }
    },
    hold(reason) {
      const entry = { reason };
      holds.add(entry);
      if (holds.size === 1) changed();
      return () => { if (holds.delete(entry) && !holds.size) changed(); };
    },
    heldBy: (reason) => [...holds].some((h) => h.reason === reason),
    get held() { return holds.size > 0; },
    onHeld: (listener) => on(heldListeners, listener),
    onCommand: (listener) => on(commandListeners, listener),
  };
}
