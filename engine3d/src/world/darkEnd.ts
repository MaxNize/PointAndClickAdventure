// Endet eine Sequenz auf einer Abblende und geht es danach durch eine Tür, fährt keine Kamera: Man sähe die Fahrt nicht. Das Bild schneidet
// im Dunkeln hinter die Tür, und der neue Raum blendet auf (features/director/rise.ts). `travel.ts` fragt beim Beginn jedes Wechsels.
import type { WorldContext } from "./context.ts";
import { curveAt } from "./sceneSchema.ts";

/** Bis zu dieser Belichtung gilt ein Bild als abgeblendet. */
export const DARK = 0.2;

type Deps = Pick<WorldContext, "host" | "stage"> & { look: Pick<WorldContext["view"], "exposure"> };

/**
 * Ist das Bild abgeblendet? Dann war es das mit Absicht: Im Spiel selbst steht die Belichtung bei 1. Auch wer eine Sequenz vor oder in ihrer
 * Abblende überspringt, kommt so ins Dunkle: Sonst hinge es am Zeitpunkt, ob die Fahrt hell, halb dunkel oder gar nicht zu sehen ist.
 */
export function createDarkEnd({ host, stage, look }: Deps): () => boolean {
  const { state, events } = host.runtime;
  /** Letzter Wert ihrer Belichtung. Beim Beginn gemerkt: Am Ende steht der Kern womöglich schon in einem anderen Raum. */
  const ends = new Map<string, number>();
  let skipped: { at: number; exposure: number } | undefined;
  events.on("cutsceneStarted", ({ cutscene }) => {
    const scene = stage.worlds.get(state.room)?.scenes[cutscene], curve = scene?.on === "cutscene" ? scene.look?.exposure : undefined;
    ends.set(cutscene, curve ? curveAt(curve).keys.at(-1)![1] : 1);
  });
  events.on("cutsceneEnded", (e) => { skipped = e.skipped ? { at: host.clock, exposure: ends.get(e.cutscene) ?? 1 } : undefined; });
  // Überspringen und Wechsel liegen im selben Zug, die Uhr des Kerns steht dazwischen.
  return () => look.exposure <= DARK || (skipped?.at === host.clock && skipped.exposure <= DARK);
}
