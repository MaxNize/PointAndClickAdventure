// Sanduhren in echter Zeit (FA-E-65, Asset-Vertrag: Sanduhr). Die Uhr gehört zum Spielstand, nicht zum Raum. Sie zählt nur in `tick`:
// Wer den Kern anhält (Menüs, Pause), hält damit auch sie an. In Gesprächen, Zwischensequenzen, Epilogen und einzelnen Sätzen steht sie, ein
// offenes Buch, Brett oder Zeitspiel hält sie nicht an. Deshalb zählt hier nicht `busy`.
import { shutBoard } from "../board/board.ts";
import { shutBook } from "../books/book.ts";
import type { ContentIndex } from "../content/load.ts";
import type { EffectRunner } from "../effects/runner.ts";
import type { Approach } from "../interaction/approach.ts";
import { shutTiming } from "../timing/session.ts";
import type { ClockDef, Effect } from "../schema/index.ts";
import { onFlag, runOf, runsFlag, TENTHS, tenthFlag, type ClockRun } from "../state/clocks.ts";
import type { World } from "../state/world.ts";
import type { EngineEvents, EventBus } from "./events.ts";
import type { GameState } from "./state.ts";

export type ClockContext = {
  /** Aktueller Inhalt, bei jedem Zugriff neu lesen (FA-DEV-08) */
  readonly content: ContentIndex;
  state: GameState;
  world: World;
  events: EventBus<EngineEvents>;
  effects: Pick<EffectRunner, "busy" | "run">;
  approach: Pick<Approach, "pending" | "cancel">;
  /** Lässt die Spielfigur stehen */
  halt(): void;
};

export type Clocks = {
  /** Am Anfang eines Ticks: die Läufe, die gerade zählen */
  counting(): ReadonlyMap<string, ClockRun>;
  /**
   * Am Ende eines Ticks: Es zählt nur, was am Anfang lief und noch läuft. So kostet ein Tick, in dem ein Gespräch endet, keine Zeit,
   * und wer im selben Tick ankommt und die Uhr anhält, gewinnt.
   */
  pass(dtMs: number, before: ReadonlyMap<string, ClockRun>): void;
  /** Nach jedem Tick, Befehl und jeder Effektliste: „abgelaufen“ auslösen, sobald nichts anderes läuft, und `runs` abgleichen */
  settle(): void;
  /** Vor dem Wechsel des Inhalts: Eine Uhr, die es danach nicht mehr gibt, ist aus. */
  drop(next: ContentIndex): void;
};

export function createClocks(ctx: ClockContext): Clocks {
  const { state, world, effects } = ctx;
  const isOn = (id: string) => state.flags.has(onFlag(id));
  const inScene = () => state.dialog !== undefined || state.epilog !== undefined || state.cutscenes.length > 0;
  const stands = () => inScene() || state.speech !== undefined;
  const defs = (): ClockDef[] => [...ctx.content.clocks.values()].map(({ def }) => def).filter(({ id }) => isOn(id));
  const run = (def: ClockDef): ClockRun => {
    const now = runOf(def, state);
    state.clocks.set(def.id, now);
    return now;
  };
  const off = (id: string) => {
    world.setFlag(runsFlag(id), false);
    world.setFlag(onFlag(id), false);
  };
  /** Als Liste statt sofort: So ruht das Spiel zwischen dem Ablauf und `elapsed` nie, und niemand sichert dazwischen. */
  const ring = ({ id, elapsed }: ClockDef): readonly Effect[] =>
    [{ type: "clearFlag", flag: runsFlag(id) }, { type: "setFlag", flag: tenthFlag(id, TENTHS) }, { type: "clearFlag", flag: onFlag(id) }, ...elapsed];

  /** Uhren ohne Rest. Die laufende Handlung kommt noch zu Ende und kann sie anhalten, begonnen wird nichts Neues mehr. */
  function elapse(empty: readonly ClockDef[]): void {
    if (empty.length === 0) return;
    if (ctx.approach.pending) {
      ctx.approach.cancel();
      ctx.events.emit("approachDropped", {});
    }
    if (!inScene()) {
      shutBook(ctx);
      shutBoard(ctx);
      shutTiming(ctx);
    }
    for (const def of empty) {
      const now = run(def);
      if (effects.busy) return;
      if (!isOn(def.id) || now.rung) continue; // Das Ende einer anderen Uhr kann diese angehalten haben.
      now.rung = true;
      ctx.halt(); // erst jetzt: `walkTo` einer laufenden Handlung wartet auf den leeren Weg
      effects.run(ring(def));
    }
  }

  return {
    counting: () => new Map(stands() ? [] : defs().map((def) => [def.id, run(def)])),
    pass(dtMs, before) {
      if (stands()) return;
      for (const [id, now] of before) {
        if (!isOn(id) || state.clocks.get(id) !== now) continue; // angehalten oder neu gestartet
        now.left = Math.max(0, now.left - dtMs);
        const gone = Math.min(TENTHS - 1, Math.floor(((now.total - now.left) * TENTHS) / now.total));
        for (let n = 1; n <= gone; n++) world.setFlag(tenthFlag(id, n));
      }
    },
    settle() {
      if (ctx.content.clocks.size === 0) return;
      // Beides zugleich gibt es nur von außen, etwa mit Flags aus der Startadresse: „abgelaufen“ gilt.
      for (const { id } of defs()) if (state.flags.has(tenthFlag(id, TENTHS))) off(id);
      if (!state.ended) elapse(defs().filter((def) => run(def).left === 0).sort((a, b) => (a.id < b.id ? -1 : 1)));
      const still = state.ended || inScene();
      for (const { def } of ctx.content.clocks.values()) world.setFlag(runsFlag(def.id), !still && isOn(def.id) && run(def).left > 0);
    },
    drop(next) {
      for (const id of ctx.content.clocks.keys()) {
        if (next.clocks.has(id)) continue;
        state.clocks.delete(id);
        off(id);
      }
    },
  };
}
