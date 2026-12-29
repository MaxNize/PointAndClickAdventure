// Befehle am offenen Zeitspiel (FA-E-63, FA-E-64). Jeder Fehler lässt den Stand unverändert. Ein Klick außerhalb von `play` ist keiner:
// Er kam nur zu spät, deshalb `ok` ohne Wirkung.
import type { CommandContext, CommandResult } from "../runtime/commands.ts";
import type { TimingSession } from "./session.ts";
import { timingSessionOf } from "./startTiming.ts";

type TimingContext = Pick<CommandContext, "state" | "runEffects">;
type Problem = CommandResult & { ok: false };

const fail = (code: string, message: string): Problem => ({ ok: false, error: { code, message } });

/** `run` meldet einen Fehler oder ändert den Stand. Danach laufen die Folgen gleich los, ohne auf `tick` zu warten. */
function atTiming({ state, runEffects }: TimingContext, type: string, run: (session: TimingSession) => Problem | undefined): CommandResult {
  const session = timingSessionOf(state);
  if (!session) return fail("command.timing-closed", `Kein Zeitspiel offen, „${type}“ hat nichts zu tun`);
  const problem = run(session);
  if (problem) return problem;
  runEffects([]);
  return { ok: true };
}
const mismatch = ({ def }: TimingSession, type: string) => fail("timing.kind-mismatch", `Zeitspiel „${def.id}“ hat die Art „${def.kind}“, „${type}“ passt nicht dazu`);

/** Befehl `hit`: ein Schlag im Takt, `after` ms nach dem letzten `tick` */
export const hitTiming = (ctx: TimingContext, { after }: { after: number }): CommandResult => atTiming(ctx, "hit", (session) => {
  if (session.def.kind !== "beat") return mismatch(session, "hit");
  session.press(after);
  return undefined;
});

/** Befehl `call`: ein Ruf, `after` ms nach dem letzten `tick` */
export const callTiming = (ctx: TimingContext, { call, after }: { call: string; after: number }): CommandResult => atTiming(ctx, "call", (session) => {
  const { def } = session;
  if (def.kind !== "call") return mismatch(session, "call");
  if (!def.calls.some(({ id }) => id === call)) return fail("timing.call-unknown", `Zeitspiel „${def.id}“ hat keinen Ruf „${call}“`);
  session.press(after, call);
  return undefined;
});

/** Befehl `calmTiming`: ohne Zeitdruck weiter (FA-E-85), jederzeit, auch während einer Liste */
export const calmTiming = (ctx: TimingContext): CommandResult => atTiming(ctx, "calmTiming", (session) => {
  session.calm();
  return undefined;
});

/** Befehl `recueTiming`: nach Pause, Ruckler oder verdecktem Fenster neu einsteigen */
export const recueTiming = (ctx: TimingContext): CommandResult => atTiming(ctx, "recueTiming", (session) => {
  session.recue();
  return undefined;
});
