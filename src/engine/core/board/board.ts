// Brett zum Legen und Bestätigen (FA-E-62, FA-E-68, FA-E-70, FA-E-74, Asset-Vertrag: Brett): Effekte `openBoard` und `resetBoard`. Ein offenes
// Brett hält die Effektliste an wie ein Gespräch, seine Sätze laufen in einem eigenen Läufer. Ist es fertig, schließt es zuerst, dann
// laufen die Folgen: So trifft nie ein Gespräch oder Raumwechsel auf ein offenes Brett. Die Befehle stehen in commands.ts.
import type { EffectContext, EffectOf, Outcome, SpawnRunner } from "../effects/types.ts";
import type { CommandResult } from "../runtime/commands.ts";
import type { GameState } from "../runtime/state.ts";
import type { Board, PlanBoard, SolveBoard } from "../schema/index.ts";
import { boardPrefix, changesTo, laidOf, limitFlag, mostWrong, solvedFlag, wrongCount, wrongFlag } from "../state/boards.ts";
import { evalCondition } from "../state/conditions.ts";
import { planEffects, shownBoard, type Refused } from "./plan.ts";
import { judge, keepPrefix, type Laid } from "./rules.ts";

/**
 * Offenes Brett in `GameState.board`. `running`: Eine Liste des Bretts läuft noch, solange lässt es sich nicht bestätigen. `refused`: Das
 * letzte `place` traf auf einen Platz, der das Stück nicht nimmt (FA-E-74). Es gilt bis zum nächsten Legen.
 */
export type OpenBoard = { readonly board: string; readonly running: boolean; refused?: Refused | undefined };

export type BoardSession = {
  /** Aktueller Inhalt, wie der Spieler ihn sieht (`shownBoard`), `undefined`, wenn es das Brett nicht mehr gibt (FA-DEV-08) */
  def(): Board | undefined;
  /** Legt oder dreht: aus der Lage wird eine neue */
  lay(change: (laid: Laid, def: Board) => Laid): void;
  confirm(): CommandResult;
};

/** Nur das offene Brett steht hier, die Befehle finden es über `GameState.board`. */
const sessions = new WeakMap<OpenBoard, BoardSession>();
export const sessionOf = ({ board }: Pick<GameState, "board">): BoardSession | undefined => board && sessions.get(board);

const fail = (code: string, message: string): CommandResult => ({ ok: false, error: { code, message } });
const missing = (board: string) => ({ error: { code: "effect.board-missing", message: `Brett „${board}“ gibt es nicht` } });

/** Schließt das offene Brett, alles bleibt liegen. Rückgabe: ob eines offen war. Ein Satz, der noch läuft, kommt zu Ende. */
export function shutBoard({ state, events }: Pick<EffectContext, "state" | "events">): boolean {
  if (!state.board) return false;
  const { board } = state.board;
  state.board = undefined;
  events.emit("boardClosed", { board });
  return true;
}

/** Löscht alles, was der Kern über das Brett weiß, auch Flags aus älterem Inhalt */
function wipe({ state, world }: EffectContext, board: string): void {
  for (const flag of [...state.flags]) if (flag.startsWith(boardPrefix(board))) world.setFlag(flag, false);
}

function createSession(ctx: EffectContext, board: string, sub: ReturnType<SpawnRunner>): BoardSession {
  const { state, world } = ctx;
  const def = () => { const now = ctx.content.boards.get(board)?.def; return now && shownBoard(now, state); };
  const lay: BoardSession["lay"] = (change) => {
    const now = def();
    if (!now) return;
    const { off, on } = changesTo(now, state.flags, change(laidOf(now, state.flags), now));
    for (const flag of off) world.setFlag(flag, false);
    for (const flag of on) world.setFlag(flag);
  };

  /**
   * Ist mit dem `n`-ten Fehler die Grenze erreicht? Mehr als `count` gibt es in Ständen aus Inhalt mit höherer Grenze. Ohne `reset`
   * laufen die Folgen nur einmal, auch wenn neuer Inhalt die Grenze hebt oder senkt.
   */
  const reached = ({ limit }: SolveBoard, n: number) => (limit && n >= limit.count && (limit.reset || !state.flags.has(limitFlag(board))) ? limit : undefined);

  /** Ein Fehler, egal wie viele Stücke falsch liegen. Über `limit.count` hinaus zählt keiner mehr, dann läuft wieder `wrong`. */
  function miss(now: SolveBoard): void {
    const n = wrongCount(now, state.flags) + 1, limit = reached(now, n);
    if (n <= mostWrong(now)) world.setFlag(wrongFlag(board, n));
    if (now.after === "prefix") lay((laid) => keepPrefix(now, laid));
    if (limit?.reset) wipe(ctx, board);
    else if (limit) world.setFlag(limitFlag(board));
    if (limit || now.after === "end") shutBoard(ctx);
    sub.run(limit ? limit.effects : now.wrong);
  }

  /** Losgehen (FA-E-74): Erst fallen Flags von Stücken weg, die nicht mehr zur Wahl stehen, dann laufen die Folgen je Platz. */
  function go(now: PlanBoard): void {
    lay((laid) => laid);
    world.setFlag(solvedFlag(board));
    shutBoard(ctx);
    sub.run(planEffects(now, laidOf(now, state.flags)));
  }

  function confirm(): CommandResult {
    const now = def();
    if (!now) return fail("command.board-closed", `Brett „${board}“ gibt es nicht mehr`);
    if (sub.busy) return fail("command.busy", "Befehl „confirmBoard“ abgelehnt: Am Brett läuft noch etwas");
    if (now.rule === "plan") {
      go(now);
      return { ok: true };
    }
    const verdict = judge(now, laidOf(now, state.flags));
    if (verdict === "incomplete") return fail("board.incomplete", `Auf dem Brett „${board}“ fehlt noch etwas`);
    if (now.needs && !evalCondition(now.needs.if, state)) sub.run(now.needs.else);
    else if (verdict === "wrong") miss(now);
    else {
      world.setFlag(solvedFlag(board));
      shutBoard(ctx);
      sub.run(now.solved);
    }
    return { ok: true };
  }
  return { def, lay, confirm };
}

/** Handler für `openBoard`: öffnet und wartet, bis das Brett zu ist und seine Folgen fertig sind. Ein gelöstes öffnet nicht mehr. */
export function openBoard(ctx: EffectContext, { board }: EffectOf<"openBoard">, spawn: SpawnRunner): Outcome {
  const { state, events } = ctx;
  if (!ctx.content.boards.has(board)) return missing(board);
  if (state.board) return { error: { code: "effect.board-open", message: `Brett „${board}“ öffnet nicht, „${state.board.board}“ ist noch offen` } };
  if (state.flags.has(solvedFlag(board))) return undefined;
  const sub = spawn(), view: OpenBoard = { board, get running() { return sub.busy; } }, session = createSession(ctx, board, sub);
  sessions.set(view, session);
  state.board = view;
  events.emit("boardOpened", { board });
  return {
    wait: {
      advance(dtMs) {
        if (dtMs > 0) sub.tick(dtMs);
        else sub.run([]);
        if (state.board === view && (state.ended || !session.def())) shutBoard(ctx); // Neuer Inhalt ohne dieses Brett: Niemand könnte es noch schließen.
        return state.board === view || sub.busy ? undefined : 0;
      },
      // Nur der laufende Satz endet, nie das Brett. Ohne `finish` hält auch das Vorspulen einer Sequenz hier an: Gelöst wird nichts von selbst.
      skip: (line) => sub.skip(line),
    },
  };
}

/** Handler für `resetBoard`: alles zurück an den Anfang, auch „gelöst“ und die Fehler. Ein offenes Brett schließt zuerst. */
export function resetBoard(ctx: EffectContext, { board }: EffectOf<"resetBoard">): Outcome {
  if (!ctx.content.boards.has(board)) return missing(board);
  if (ctx.state.board?.board === board) shutBoard(ctx);
  wipe(ctx, board);
  return undefined;
}
