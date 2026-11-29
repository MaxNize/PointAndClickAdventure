// Port `Clock` (Engine-Konzept: Schichten, Zeitmodell). Liefert dem Kern Zeit in Frames. Im Browser steckt
// requestAnimationFrame dahinter (src/engine/adapters/rafClock.ts), in Tests ein Taktgeber von Hand.
import type { Runtime } from "./runtime.ts";

export type Clock = {
  /** Ruft `onFrame` je Frame mit der seit dem letzten Frame vergangenen Zeit in Millisekunden. Die Rückgabe stoppt. */
  start(onFrame: (dtMs: number) => void): () => void;
};

/** Verbindet Laufzeit und Uhr: Jeder Frame ruft `tick`. Die Rückgabe stoppt die Schleife. */
export const runLoop = (runtime: Pick<Runtime, "tick">, clock: Clock): (() => void) => clock.start((dt) => runtime.tick(dt));
