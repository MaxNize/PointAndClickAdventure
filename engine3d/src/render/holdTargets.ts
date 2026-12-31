// Hält die Ziele eines Hauptpasses, solange noch Programme übersetzt werden. `compileAsync` von three sammelt erst alle
// Flächen und baut ihre Programme dann über viele Bilder verteilt. Die Formate von Farbe und Tiefe liest es erst, wenn eine
// Fläche an der Reihe ist. Wird das Ziel vorher freigegeben, fehlen sie, und jedes weitere Programm scheitert: „Async
// render pipeline creation failed … depthStencil format“. Das trifft einen Umbau, den ein neuer Wunsch überholt, und das
// Aufwärmen der Säle (warmup.ts), wenn die neue Kette den alten Hauptpass ablöst.
import type { PassNode } from "three/webgpu";

type Hold = <T extends Pick<PassNode, "compileAsync" | "dispose">>(pass: T) => T;
type Counted = (run: () => Promise<void>) => Promise<void>;
/** Wie ein Pass in Obhut mitzählt */
const counters = new WeakMap<object, Counted>();
/** Führt `run` so aus, als übersetzte der Pass selbst: Steht er in Obhut, bleibt sein Ziel bis zum Ende. Für einzelne Netze (warmPass.ts) */
export const whileHeld = (pass: object, run: () => Promise<void>): Promise<void> => (counters.get(pass) ?? ((free) => free()))(run);
/** `later`: führt `free` aus, sobald kein Pass mehr übersetzt. Für andere Ziele mit den Formaten des Hauptpasses (floorMirror.ts). */
export type TargetHolder = Hold & { later(free: () => void): void };

/**
 * Gibt eine Funktion zurück, die einen Pass in Obhut nimmt. Dessen `dispose` wirkt danach erst, wenn kein Pass mehr übersetzt.
 * Der eigene genügt nicht: Pässe mit gleichen Zielen teilen sich in three die Angaben zum Ziel (`RenderContexts`), und dort
 * steht das zuletzt benutzte.
 */
export function createTargetHolder(): TargetHolder {
  const waiting = new Set<() => void>();
  let running = 0;
  const later = (free: () => void) => { if (running) waiting.add(free); else free(); };
  const counted: Counted = async (run) => {
    running++;
    try { await run(); } finally {
      if (--running === 0) { for (const free of waiting) free(); waiting.clear(); }
    }
  };
  const hold: Hold = (pass) => {
    const compile = pass.compileAsync.bind(pass), dispose = pass.dispose.bind(pass);
    counters.set(pass, counted);
    pass.compileAsync = (renderer) => counted(() => compile(renderer));
    pass.dispose = () => { later(dispose); };
    return pass;
  };
  return Object.assign(hold, { later });
}
