// Entdecken in der Schrittrunde (FA-E-71, Asset-Vertrag: Schrittrunde). Geprüft wird nach jeder Bewegung und Änderung, auch während etwas
// anderes läuft: Die Spielfigur geht dabei weiter und käme sonst an jedem Wächter vorbei. Die Folgen warten, bis nichts mehr läuft.
import type { ContentIndex } from "../content/load.ts";
import type { EffectRunner } from "../effects/runner.ts";
import type { Approach } from "../interaction/approach.ts";
import { spots } from "../rounds/post.ts";
import { isAt, placementOf } from "../scene/placement.ts";
import type { Point } from "../schema/index.ts";
import type { PostRound } from "../schema/round.ts";
import { postStandOf, seenFlag } from "../state/rounds.ts";
import type { EngineEvents, EventBus } from "./events.ts";
import type { GameState } from "./state.ts";

export type WatchContext = {
  /** Aktueller Inhalt, bei jedem Zugriff neu lesen (FA-DEV-08) */
  readonly content: ContentIndex;
  state: GameState;
  events: EventBus<EngineEvents>;
  effects: Pick<EffectRunner, "busy" | "run">;
  approach: Pick<Approach, "pending" | "cancel">;
  /** Lässt die Spielfigur stehen */
  halt(): void;
};

export type Watch = {
  /** Sieht ein Wächter die Spielfigur seit dem letzten Aufruf? `passed`: Wegpunkte dazwischen */
  look(passed?: readonly Point[]): void;
  /** Löst ein Entdecken aus, sobald nichts anderes läuft */
  settle(): void;
};

export function createWatch(ctx: WatchContext): Watch {
  const { state, effects } = ctx;
  let last: Point | undefined;
  ctx.events.on("roomEntered", () => {
    last = undefined;
    state.spotted = undefined;
  });
  // Vorspulen stellt die Spielfigur sofort ans Ziel, das ist kein Weg durch die Kreise dazwischen. Danach zählt nur, wo sie steht.
  ctx.events.on("cutsceneEnded", () => {
    last = undefined;
  });
  const inScene = () => state.dialog !== undefined || state.epilog !== undefined || state.cutscenes.length > 0;
  const rounds = (): PostRound[] => [...ctx.content.rounds.values()].flatMap(({ def }) => (def.rule === "post" && def.room === state.room ? [def] : []));

  /** Am Posten zu sehen, also dort sichtbar und nicht gerade unterwegs */
  function present(figure: string): boolean {
    const room = ctx.content.rooms.get(state.room)?.def, placed = room && placementOf(room, figure, state), pose = state.figures.get(`figur-${figure}`);
    return placed !== undefined && (pose === undefined || (pose.path.length === 0 && isAt(pose, placed)));
  }
  const seenOn = (way: readonly Point[]) => rounds().find((def) => {
    const stand = postStandOf(def, state.flags);
    return way.some((to, i) => spots(def, stand, present, way[i - 1] ?? to, to));
  })?.id;

  return {
    look(passed = []) {
      const here: Point = [state.player.x, state.player.y], way = [last ?? here, ...passed, here];
      last = here;
      if (state.ended || inScene()) return;
      state.spotted ??= seenOn(way);
      if (state.spotted === undefined || !ctx.approach.pending) return;
      ctx.approach.cancel();
      ctx.events.emit("approachDropped", {});
    },
    settle() {
      if (state.spotted === undefined || state.ended || inScene() || effects.busy) return;
      const def = rounds().find(({ id }) => id === state.spotted);
      state.spotted = undefined;
      if (!def) return;
      ctx.halt(); // erst jetzt: `walkTo` einer laufenden Handlung wartet auf den leeren Weg
      effects.run([{ type: "setFlag", flag: seenFlag(def.id) }, ...def.spotted]);
    },
  };
}
