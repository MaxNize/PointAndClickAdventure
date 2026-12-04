// Befehle an den Kern (FA-E-07, Engine-Konzept: Befehle und Ereignisse). Die Darstellung übersetzt Eingaben in
// Befehle. Jeder Befehl wird mit Zod geprüft und läuft über einen Handler je Typ (Modulschnitt: Registry statt switch).
// Neue Befehle: Schema in `command` ergänzen, Handler in `HANDLERS` eintragen.
import { z } from "zod";
import type { ContentIndex } from "../content/load.ts";
import type { EffectRunner } from "../effects/runner.ts";
import { point } from "../schema/common.ts";
import type { RuntimeError } from "./events.ts";
import { planWalk } from "./movement.ts";
import type { GameState } from "./state.ts";

export const command = z.discriminatedUnion("type", [
  /** Spielfigur läuft zum Punkt in viewBox-Einheiten des Raums. */
  z.strictObject({ type: z.literal("walkTo"), point }),
  /** Überspringt den laufenden Sprechtext (FA-E-18), später auch Zwischensequenzen (FA-E-20). Ohne ihn passiert nichts. */
  z.strictObject({ type: z.literal("skip") }),
]);

export type Command = z.infer<typeof command>;
export type CommandResult = { ok: true } | { ok: false; error: RuntimeError };
export type CommandContext = { content: ContentIndex; state: GameState; effects: Pick<EffectRunner, "skip"> };

type Handler<C extends Command> = (ctx: CommandContext, cmd: C) => CommandResult;
type Handlers = { [K in Command["type"]]: Handler<Extract<Command, { type: K }>> };

const fail = (code: string, message: string): CommandResult => ({ ok: false, error: { code, message } });

const HANDLERS: Handlers = {
  walkTo: ({ content, state }, cmd) => {
    const room = content.rooms.get(state.room);
    if (!room) return fail("state.ref-missing", `Raum „${state.room}“ gibt es nicht`);
    return planWalk(room.def.walkable, state.player, cmd.point);
  },
  skip: ({ effects }) => {
    effects.skip();
    return { ok: true };
  },
};

/** Prüft und führt einen Befehl aus. Unbekannte oder ungültige Befehle ändern nichts und liefern `command.invalid`. */
export function runCommand(ctx: CommandContext, input: unknown): CommandResult {
  const parsed = command.safeParse(input);
  if (!parsed.success) return fail("command.invalid", `Befehl ungültig: ${parsed.error.issues.map((i) => i.message).join("; ")}`);
  const cmd = parsed.data;
  return (HANDLERS[cmd.type] as Handler<Command>)(ctx, cmd);
}
