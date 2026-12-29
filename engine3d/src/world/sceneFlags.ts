// Erreichte Marken der laufenden Szene oder des offenen Zeitspiels als Flags `szene.<id>.<marke>` (FA-E-41). Sie gelten für `when` in
// world3d wie die Flags des Spielkerns, stehen aber nie im Spielstand: Mit der Szene sind sie weg. Gesetzt werden sie nur von
// features/director/scenes und features/timing. Jeder Wechsel stellt alle Figuren neu hin: Wer eine ausblendet, setzt zuerst die Marken.
import { markFlag } from "./sceneSchema.ts";

export type SceneFlags = {
  /** Lebt weiter: immer der jetzige Stand */
  readonly names: ReadonlySet<string>;
  /** Alle erreichten Marken dieser Szene. Eine leere Liste nimmt sie zurück. */
  set(scene: string, marks: readonly string[]): void;
  clear(): void;
  /** Meldet nur echte Wechsel, je Aufruf einmal */
  onChange(listener: () => void): () => void;
};

export function createSceneFlags(): SceneFlags {
  const names = new Set<string>(), listeners = new Set<() => void>();
  const replace = (own: (name: string) => boolean, next: readonly string[]) => {
    const gone = [...names].filter((n) => own(n) && !next.includes(n)), added = next.filter((n) => !names.has(n));
    if (gone.length + added.length === 0) return;
    for (const n of gone) names.delete(n);
    for (const n of added) names.add(n);
    for (const listener of [...listeners]) listener();
  };
  return {
    names,
    set: (scene, marks) => replace((n) => n.startsWith(markFlag(scene, "")), marks.map((m) => markFlag(scene, m))),
    clear: () => replace(() => true, []),
    onChange(listener) { listeners.add(listener); return () => void listeners.delete(listener); },
  };
}
