// Ablauf am Brett im Raum (FA-E-62), ohne Browser: öffnen, weglegen, bestätigen, kleben. Der Kern sagt, ob ein Brett offen ist und was
// das Bestätigen ergab, hier entsteht nur das Bild dazu.
import type { Runtime } from "@engine/core/runtime/runtime.ts";
import { evalCondition } from "@engine/core/state/conditions.ts";
import { solvedFlag } from "@engine/core/state/boards.ts";
import type { BoardLook } from "../../../world/boardSchema.ts";
import { TIMES } from "./times.ts";

/** So lange (s) wartet das Bild höchstens noch auf den Kern, wenn der Leim fest ist */
const PATIENCE = 0.5;
export type FlowDeps = {
  runtime: Runtime; board: string; look: Pick<BoardLook, "when" | "glue">;
  near(): void; home(): void; /** Knöpfe und Hand */ table(on: boolean): void;
};

export function createFlow({ runtime, board, look, near, home, table }: FlowDeps) {
  const { state } = runtime;
  let phase: "idle" | "open" | "glue" = "idle", glued = 0, wrong = false, opened = false;
  const shows = () => state.board?.board === board, still = () => evalCondition(look.when, state);
  const away = () => { phase = "idle"; home(); };
  return {
    get phase() { return phase; },
    /** Sekunden seit dem Bestätigen, solange der Leim zu sehen ist */
    get glued() { return phase === "glue" ? glued : undefined; },
    get wrong() { return wrong; },
    /** Liegen die Stücke auf dem Tisch? Weggelegt bleiben sie da, auch nach dem Laden, wenn schon eines liegt. */
    get out() { return phase !== "idle" || (still() && (opened || [...state.flags].some((f) => f.startsWith(`board.${board}.at.`) || f.startsWith(`board.${board}.turn.`)))); },
    leave() { if (phase === "open") runtime.dispatch({ type: "closeBoard" }); },
    confirm() {
      if (phase !== "open" || !runtime.dispatch({ type: "confirmBoard" }).ok || shows()) return;
      table(false);
      glued = 0; wrong = !state.flags.has(solvedFlag(board));
      if (look.glue) phase = "glue"; else away();
    },
    /** Der Raum geht, mitten in was auch immer */
    drop() { if (phase !== "idle") { table(false); phase = "idle"; } },
    update(dt: number) {
      if (phase === "idle" && shows()) { phase = "open"; opened = true; table(true); near(); }
      else if (phase === "open" && !shows()) { table(false); away(); }
      // Der Leim ist fest, sobald der Kern die Stücke wegnimmt: Dann zeigt der Raum sein eigenes Ergebnis.
      else if (phase === "glue") { glued += dt; if (glued >= TIMES.end && (!still() || glued >= TIMES.end + PATIENCE)) away(); }
    },
  };
}
export type Flow = ReturnType<typeof createFlow>;
