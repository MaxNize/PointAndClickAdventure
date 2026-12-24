// Hält die Ziele eines Hauptpasses, solange noch Programme übersetzt werden. `compileAsync` von three sammelt erst alle
// Flächen und baut ihre Programme dann über viele Bilder verteilt. Die Formate von Farbe und Tiefe liest es erst, wenn eine
// Fläche an der Reihe ist. Wird das Ziel vorher freigegeben, fehlen sie, und jedes weitere Programm scheitert: „Async
// render pipeline creation failed … depthStencil format“. Das trifft einen Umbau, den ein neuer Wunsch überholt, und das
// Aufwärmen der Säle (warmup.ts), wenn die neue Kette den alten Hauptpass ablöst.
import type { PassNode } from "three/webgpu";

/**
 * Gibt eine Funktion zurück, die einen Pass in Obhut nimmt. Dessen `dispose` wirkt danach erst, wenn kein Pass mehr übersetzt.
 * Der eigene genügt nicht: Pässe mit gleichen Zielen teilen sich in three die Angaben zum Ziel (`RenderContexts`), und dort
 * steht das zuletzt benutzte.
 */
export function createTargetHolder(): <T extends Pick<PassNode, "compileAsync" | "dispose">>(pass: T) => T {
  const waiting = new Set<() => void>();
  let running = 0;
  return (pass) => {
    const compile = pass.compileAsync.bind(pass), dispose = pass.dispose.bind(pass);
    pass.compileAsync = async (renderer) => {
      running++;
      try { await compile(renderer); } finally {
        if (--running === 0) { for (const free of waiting) free(); waiting.clear(); }
      }
    };
    pass.dispose = () => { if (running) waiting.add(dispose); else dispose(); };
    return pass;
  };
}
