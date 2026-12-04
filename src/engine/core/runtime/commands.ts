// Befehle an den Kern (FA-E-07, Engine-Konzept: Befehle und Ereignisse). Die Darstellung übersetzt Eingaben in
// Befehle. Jeder Befehl wird mit Zod geprüft und läuft über einen Handler je Typ (Modulschnitt: Registry statt switch).
// Neue Befehle: Schema in `command` ergänzen, Handler in `HANDLERS` eintragen.
import { z } from "zod";
import type { ContentIndex } from "../content/load.ts";
import type { Approach } from "../interaction/approach.ts";
import { interact } from "../interaction/interact.ts";
import { VERBS } from "../interaction/targets.ts";
import { point } from "../schema/common.ts";
import type { Effect } from "../schema/index.ts";
import type { RuntimeError } from "./events.ts";
import { planWalk } from "./movement.ts";
import type { GameState } from "./state.ts";

export const command = z.discriminatedUnion("type", [
  /** Spielfigur läuft zum Punkt in viewBox-Einheiten des Raums. */
  z.strictObject({ type: z.literal("walkTo"), point }),
  /** Verb auf ein Interaktionsziel anwenden: hinlaufen, dann die Effekte des Verbs (FA-E-06). */
  z.strictObject({ type: z.literal("interact"), target: z.string().min(1), verb: z.enum(VERBS) }),
]);

export type Command = z.infer<typeof command>;
export type CommandResult = { ok: true } | { ok: false; error: RuntimeError };
export type CommandContext = {
  content: ContentIndex;
  state: GameState;
  /** Ein Effekt wartet oder Effekte stehen an (`runtime.busy`, FA-E-17). */
  busy: boolean;
  /** Hinlaufen, dann handeln (FA-E-06). */
  approach: Approach;
  runEffects(effects: readonly Effect[]): void;
};

/**
 * Befehlstypen, die der Kern auch annimmt, während ein Skript läuft. FA-E-18 ergänzt `skip`, FA-E-19 `choose`.
 * Alle anderen lehnt `runCommand` dann mit `command.busy` ab.
 */
export const ALLOWED_WHILE_BUSY: readonly string[] = [];

type Handler<C extends Command> = (ctx: CommandContext, cmd: C) => CommandResult;
type Handlers = { [K in Command["type"]]: Handler<Extract<Command, { type: K }>> };

const fail = (code: string, message: string): CommandResult => ({ ok: false, error: { code, message } });

const HANDLERS: Handlers = {
  walkTo: ({ content, state }, cmd) => {
    const room = content.rooms.get(state.room);
    if (!room) return fail("state.ref-missing", `Raum „${state.room}“ gibt es nicht`);
    return planWalk(room.def.walkable, state.player, cmd.point);
  },
  interact,
};

/**
 * Prüft und führt einen Befehl aus. Unbekannte oder ungültige Befehle ändern nichts und liefern `command.invalid`.
 * Läuft ein Skript, liefern alle Befehle außer `ALLOWED_WHILE_BUSY` `command.busy`. Jeder angenommene Befehl verwirft
 * eine vorgemerkte Aktion (Anlaufweg, FA-E-06), auch wenn er danach scheitert.
 */
export function runCommand(ctx: CommandContext, input: unknown): CommandResult {
  const parsed = command.safeParse(input);
  if (!parsed.success) return fail("command.invalid", `Befehl ungültig: ${parsed.error.issues.map((i) => i.message).join("; ")}`);
  const cmd = parsed.data;
  if (ctx.busy && !ALLOWED_WHILE_BUSY.includes(cmd.type)) return fail("command.busy", `Befehl „${cmd.type}“ abgelehnt: Ein Skript läuft`);
  ctx.approach.cancel();
  return (HANDLERS[cmd.type] as Handler<Command>)(ctx, cmd);
}
