// Warten bis zur Ruhe: Zeit in kleinen Ticks, bis der nächste Schritt eines Wegs folgen kann. Ohne Browser für den Abspieler
// (tools/content/demoPlay.mjs, FA-DEV-16), im Browser für die Szenenauswahl der 3D-Fassung (engine3d/src/dev, FA-DEV-30).
import { shutBook } from "../books/book.ts";
import type { Runtime } from "../runtime/runtime.ts";
import { atRest } from "./steps.ts";

/** Tick in Millisekunden Spielzeit und Obergrenze je Schritt gegen Endlosschleifen */
export type SettleOptions = { tickMs: number; maxStepMs: number };
export const DEFAULTS: Readonly<SettleOptions> = Object.freeze({ tickMs: 50, maxStepMs: 300_000 });

/**
 * Tickt, bis die Laufzeit ruht. `untilBusy`: schon anhalten, sobald ein Skript läuft, damit ein folgender `skip`
 * etwas zu überspringen hat. Ein offenes Buch (FA-E-78) schließt sich gleich, hier liest niemand. Rückgabe: true bei Ruhe, false nach `maxStepMs` Spielzeit.
 */
export function settle(rt: Pick<Runtime, "state" | "events" | "busy" | "tick">, { tickMs, maxStepMs }: SettleOptions, untilBusy = false): boolean {
  for (let t = 0; ; t += tickMs) {
    const reading = shutBook(rt);
    if (!reading && (atRest(rt) || (untilBusy && rt.busy))) return true;
    if (t >= maxStepMs) return false;
    rt.tick(tickMs);
  }
}
