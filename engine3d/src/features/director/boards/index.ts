// Bretter, die im Raum auf einem Tisch liegen (FA-E-62, docs/vertrag/brett.md). Welches Brett wo liegt und wie es aussieht, steht in
// szenen.json unter `boards`. Hier hängen Hand, Knöpfe und die Tische der stehenden Räume aneinander.
import { confirmLabel, refusedLine } from "@engine/core/board/plan.ts";
import type { Board } from "@engine/core/schema/index.ts";
import { turnsIn } from "@engine/core/state/boards.ts";
import type { WorldContext } from "../../../world/context.ts";
import type { StageRoom } from "../../../world/stage.ts";
import type { Desk } from "../desk.ts";
import type { SceneCamera } from "../scene.ts";
import { createHand } from "./hand.ts";
import type { Layout } from "./layout.ts";
import type { Hand } from "./motion.ts";
import { putOnTable } from "./onTable.ts";
import { createPanel } from "./panel.ts";
import { createTable, type Table } from "./table.ts";
import { toldOf } from "./told.ts";

/** Darf man bestätigen? Losgehen geht immer (FA-E-74), sonst muss alles liegen. */
const mayGo = (def: Board, { ids, numberOf }: Layout) => def.rule === "plan" || Object.keys(def.solution).length <= ids.filter((id) => numberOf(id)).length;
const NONE: Hand = { at: [0, 0], direct: false };

export function createBoards(ctx: WorldContext, desk: Desk): SceneCamera {
  const { renderer, host: { runtime } } = ctx, { state } = runtime, tables = new Set<Table>();
  const busy = () => [...tables].find((t) => t.flow.phase !== "idle");
  /** Knöpfe und Hand entstehen mit dem ersten Tisch. Die meisten Räume haben keinen. */
  const createDesktop = () => {
    const panel = createPanel({ confirm: () => busy()?.flow.confirm(), close: () => busy()?.flow.leave() });
    const hand = createHand({
      canvas: renderer.domElement, layout: () => busy()?.layout, point: (x, y) => busy()?.point(x, y), panel: panel.root,
      open: () => busy() !== undefined && !document.querySelector("dialog[open]"), live: () => busy()?.flow.phase === "open", close: () => busy()?.flow.leave(),
      hush() { if (!state.speech) return false; runtime.dispatch({ type: "skip", line: true }); return true; },
    });
    return { panel, hand };
  };
  let desktop: ReturnType<typeof createDesktop> | undefined;
  const build = (room: StageRoom, id: string) => {
    const def = runtime.content.boards.get(id)?.def, root = room.boards.get(id);
    if (!def || !root) return []; // Dann zeigt die Oberfläche Papierstreifen.
    const { panel, hand } = (desktop ??= createDesktop());
    const table = createTable({ ctx, desk, room, def, look: room.world.boards[id]!, root, hands(on) { hand.release(); panel.show(on); } }), off = putOnTable(id);
    tables.add(table);
    return [() => { table.dispose(); tables.delete(table); off(); }];
  };
  const draw = ({ panel, hand }: NonNullable<typeof desktop>, now: Table | undefined) => {
    panel.dusk([...tables].some((t) => t.near));
    if (!now) return;
    const { def, layout } = now, turns = turnsIn(def) > 1, refused = hand.hand.held === undefined ? refusedLine(def, state.board?.refused) : undefined;
    panel.label(confirmLabel(def)); panel.help(turns); panel.known(hand.known(turns)); panel.say(state.speech?.text ?? refused); panel.tell(toldOf(now, hand.hand, runtime));
    panel.ready(mayGo(def, layout));
  };
  return {
    room(room) {
      const undo = Object.keys(room.world.boards).flatMap((id) => build(room, id));
      return undo.length ? { dispose() { for (const back of undo) back(); desktop?.panel.dusk(false); } } : undefined;
    },
    update(dt) {
      if (!desktop) return;
      for (const t of tables) t.update(dt, t.flow.phase === "open" ? desktop.hand.hand : NONE);
      draw(desktop, busy());
    },
    reset() { for (const t of tables) t.reset(); desktop?.panel.dusk(false); },
    dispose() { desktop?.hand.dispose(); desktop?.panel.dispose(); },
  };
}
