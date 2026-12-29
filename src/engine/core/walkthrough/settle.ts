// Einen Schritt eines Wegs ausführen und warten bis zur Ruhe: Zeit in kleinen Ticks, bis der nächste folgen kann. Ohne Browser für den Abspieler
// (tools/content/demoPlay.mjs, FA-DEV-16), im Browser für die Szenenauswahl der 3D-Fassung (engine3d/src/dev, FA-DEV-30).
import { shutBook } from "../books/book.ts";
import { refuseAfterEnd } from "../effects/ending/ending.ts";
import { shutEpilog } from "../epilogs/epilog.ts";
import type { CommandResult } from "../runtime/commands.ts";
import type { RuntimeError } from "../runtime/events.ts";
import type { Runtime } from "../runtime/runtime.ts";
import { playTiming } from "./playTiming.ts";
import { atRest, timingOf, toCommand, waitOf } from "./steps.ts";

/** Tick in Millisekunden Spielzeit und Obergrenze je Schritt gegen Endlosschleifen */
export type SettleOptions = { tickMs: number; maxStepMs: number };
export const DEFAULTS: Readonly<SettleOptions> = Object.freeze({ tickMs: 50, maxStepMs: 300_000 });

/**
 * Tickt, bis die Laufzeit ruht. `untilBusy`: schon anhalten, sobald ein Skript läuft, damit ein folgender `skip`
 * etwas zu überspringen hat. Ein offenes Buch (FA-E-78) und ein Epilog (FA-E-79) enden gleich, hier liest niemand. Rückgabe: true bei Ruhe, false nach `maxStepMs` Spielzeit.
 */
export function settle(rt: Pick<Runtime, "state" | "events" | "busy" | "tick">, { tickMs, maxStepMs }: SettleOptions, untilBusy = false): boolean {
  for (let t = 0; ; t += tickMs) {
    const reading = shutBook(rt) || shutEpilog(rt);
    if (!reading && (atRest(rt) || (untilBusy && rt.busy))) return true;
    if (t >= maxStepMs) return false;
    rt.tick(tickMs);
  }
}

/** `error`: Der Kern lehnt den Schritt ab. Ohne `error` ist der Schritt selbst falsch geschrieben. */
export type StepResult = { ok: true } | { ok: false; message: string; error?: RuntimeError };
export type Player = Pick<Runtime, "state" | "content" | "events" | "dispatch" | "tick">;

const resultOf = (result: CommandResult): StepResult => (result.ok ? result : { ok: false, message: result.error.message, error: result.error });

/** Lässt `ms` Spielzeit in Ticks vergehen, egal was dabei geschieht. Nach dem Spielende ist auch Warten kein Schritt mehr. */
function pass(rt: Player, ms: number, tickMs: number): StepResult {
  const refused = refuseAfterEnd(rt.state);
  if (refused) return resultOf(refused);
  for (let left = ms; left > 0; left -= tickMs) rt.tick(Math.min(tickMs, left));
  return { ok: true };
}

/** Führt einen Schritt aus: einen Befehl, `wait` (FA-E-65) oder ein ganzes Zeitspiel (`timing`, FA-E-63, FA-E-64). Danach wartet der Abspieler mit `settle`, bis alles ruht. */
export function playStep(rt: Player, step: unknown, { tickMs }: Pick<SettleOptions, "tickMs">): StepResult {
  const wait = waitOf(step);
  if (wait) return wait.ok ? pass(rt, wait.ms, tickMs) : wait;
  const timing = timingOf(step);
  if (timing) return timing.ok ? playTiming(rt, timing.plan, tickMs) : timing;
  const mapped = toCommand(step);
  return mapped.ok ? resultOf(rt.dispatch(mapped.command)) : mapped;
}
