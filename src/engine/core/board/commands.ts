// Befehle am offenen Brett (FA-E-62, FA-E-68, Asset-Vertrag: Brett). Jeder Fehler lässt den Stand unverändert.
import type { CommandContext, CommandResult } from "../runtime/commands.ts";
import type { Board } from "../schema/index.ts";
import { sessionOf, shutBoard, type BoardSession } from "./board.ts";
import { place, turn } from "./rules.ts";

type BoardContext = Pick<CommandContext, "state" | "events" | "runEffects">;

const OK: CommandResult = { ok: true };
const fail = (code: string, message: string): CommandResult => ({ ok: false, error: { code, message } });

function atBoard({ state }: BoardContext, type: string, run: (session: BoardSession, def: Board) => CommandResult): CommandResult {
  const session = sessionOf(state), def = session?.def();
  return session && def ? run(session, def) : fail("command.board-closed", `Kein Brett offen, „${type}“ hat nichts zu tun`);
}
const unknownPiece = ({ id, pieces }: Board, piece: string) =>
  (Object.hasOwn(pieces, piece) ? undefined : fail("board.piece-unknown", `Brett „${id}“ hat kein Stück „${piece}“`));

/** Befehl `place`: legt ein Stück auf einen Platz, auf einem belegten tauschen beide. `null` legt es neben das Brett. */
export const placePiece = (ctx: BoardContext, cmd: { piece: string; place: string | null }): CommandResult => atBoard(ctx, "place", (session, def) => {
  const unknown = unknownPiece(def, cmd.piece);
  if (unknown) return unknown;
  if (cmd.place !== null && !def.places.some(({ id }) => id === cmd.place)) return fail("board.place-unknown", `Brett „${def.id}“ hat keinen Platz „${cmd.place}“`);
  session.lay((laid) => place(laid, cmd.piece, cmd.place ?? undefined));
  return OK;
});

/** Befehl `turnPiece`: dreht ein Stück um einen Schritt, egal wo es liegt. */
export const turnPiece = (ctx: BoardContext, { piece, by }: { piece: string; by: 1 | -1 }): CommandResult => atBoard(ctx, "turnPiece", (session, def) => {
  const unknown = unknownPiece(def, piece);
  if (unknown) return unknown;
  session.lay((laid) => turn(laid, piece, by, def.turns ?? 1));
  return OK;
});

/** Befehl `confirmBoard`: wertet die Lage. Danach laufen die Folgen gleich los, ohne auf `tick` zu warten. */
export const confirmBoard = (ctx: BoardContext): CommandResult => atBoard(ctx, "confirmBoard", (session) => {
  const result = session.confirm();
  if (result.ok) ctx.runEffects([]);
  return result;
});

/** Befehl `closeBoard`: weglegen. Das kostet nichts, und alles bleibt liegen. */
export function closeBoard(ctx: BoardContext): CommandResult {
  if (!shutBoard(ctx)) return fail("command.board-closed", "Kein Brett offen, „closeBoard“ hat nichts zu tun");
  ctx.runEffects([]);
  return OK;
}
