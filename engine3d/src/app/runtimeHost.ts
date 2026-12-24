// Hält die Laufzeit des Kerns und ihre Uhr. Die Darstellung darf die Uhr anhalten (Fahrt durch die Tür), sonst ändert sie
// nichts am Spielstand. `runtime` ist die Laufzeit des Kerns, nur `dispatch` meldet zusätzlich jeden Befehl. So bemerken
// Kamera, Figuren und Tests auch Befehle, die übernommene Teile der Engine selbst schicken.
import type { Command, CommandResult } from "@engine/core/runtime/commands.ts";
import type { Runtime } from "@engine/core/runtime/runtime.ts";

export type CommandListener = (command: Command, result: CommandResult) => void;

export type RuntimeHost = {
  readonly runtime: Runtime;
  /** Einmal je Bild. Solange jemand die Uhr hält, vergeht keine Spielzeit. */
  frame(dtMs: number): void;
  /** Hält die Uhr an, bis die Rückgabe gerufen wird. Mehrere Gründe zugleich sind möglich. */
  hold(reason: string): () => void;
  /** Steht die Uhr? Dann nimmt die Oberfläche keine Befehle an. */
  readonly held: boolean;
  /** Meldet Anhalten und Weiterlaufen. Passt zu `useSyncExternalStore`. */
  onHeld(listener: () => void): () => void;
  onCommand(listener: CommandListener): () => void;
};

export function createRuntimeHost(core: Runtime): RuntimeHost {
  const holds = new Set<{ reason: string }>();
  const heldListeners = new Set<() => void>();
  const commandListeners = new Set<CommandListener>();
  const runtime: Runtime = Object.create(core, {
    dispatch: {
      value(command: unknown) {
        const result = core.dispatch(command);
        for (const listener of [...commandListeners]) listener(command as Command, result);
        return result;
      },
    },
  }) as Runtime;
  const changed = () => { for (const listener of [...heldListeners]) listener(); };
  const on = <T>(set: Set<T>, listener: T) => { set.add(listener); return () => void set.delete(listener); };
  return {
    runtime,
    frame(dtMs) { if (!holds.size) core.tick(dtMs); },
    hold(reason) {
      const entry = { reason };
      holds.add(entry);
      if (holds.size === 1) changed();
      return () => { if (holds.delete(entry) && !holds.size) changed(); };
    },
    get held() { return holds.size > 0; },
    onHeld: (listener) => on(heldListeners, listener),
    onCommand: (listener) => on(commandListeners, listener),
  };
}
