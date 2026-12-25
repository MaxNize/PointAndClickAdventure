// Bausteine der laufenden und der wartenden Szene (FA-E-41): legt sie an, dreht sie mit der Uhr des Kerns weiter und räumt sie ab.
import type { WorldContext } from "../../../../world/context.ts";
import type { Play } from "../../../../world/sceneSchema.ts";
import type { Part } from "../turns.ts";
import { createDoor } from "./door.ts";
import { actorKey, createFigurePlay } from "./figure.ts";
import type { OwnBlocks } from "./own.ts";
import type { PlayEnd, Playing, PlayNow } from "./playing.ts";
import { createText, createTextView, type TextView } from "./text.ts";

type Named = Playing & { /** Figur, die er führt */ who?: string };
export type Plays = {
  update(part: Part, exposure: () => number): void;
  /** Die Szene wartet noch auf den Raumwechsel: Ihre Figuren stehen schon am Anfang, die Spielfigur nur mit `player`. */
  wait(part: Part, player: boolean): void;
  /** Endstand der Szene */
  rest(part: Part, exposure: number): void;
  end(part: Part, how: PlayEnd): void;
};

export function createPlays({ host, stage, actor }: Pick<WorldContext, "host" | "stage" | "actor">, own: OwnBlocks, viewOf: (lines: readonly string[]) => TextView = createTextView): Plays {
  const running = new Map<Part, { plays: Named[]; clock: number }>();
  const build = ({ room, scene: { plays = [] } }: Part): Named[] => {
    const { frame } = stage.plan(room), figures = Map.groupBy(plays.filter((p) => p.do === "figure"), (p) => p.who), at = { actor: (key: string) => actor(key, room), frame, state: host.runtime.state };
    const one = (p: Exclude<Play, { do: "figure" }>): Named => (p.do === "text" ? createText(p, viewOf) : p.do === "door" ? createDoor(p, stage) : own.play(p, room));
    return [...[...figures].map(([who, mine]) => ({ who, ...createFigurePlay(who, mine, at) })), ...plays.flatMap((p) => (p.do === "figure" ? [] : [one(p)]))];
  };
  const of = (part: Part) => { let r = running.get(part); if (!r) running.set(part, (r = { plays: build(part), clock: host.clock })); return r; };
  const now = (part: Part, clock: number, exposure: () => number): PlayNow => {
    const t = part.time(), since = (mark: string | undefined) => { const from = part.anchors.timeOf(mark); return from === undefined || t < from ? undefined : t - from; };
    return { since, t, dt: (host.clock - clock) / 1000, exposure };
  };
  return {
    update(part, exposure) {
      const r = of(part), at = now(part, r.clock, exposure);
      r.clock = host.clock;
      for (const p of r.plays) p.update(at);
    },
    wait(part, player) {
      const r = of(part), at = now(part, host.clock, () => 1);
      for (const p of r.plays) if (p.who !== undefined && (player || actorKey(p.who) !== actorKey("player"))) p.update({ ...at, waits: true });
    },
    rest(part, exposure) { const at = now(part, host.clock, () => exposure); for (const p of of(part).plays) p.update({ ...at, since: () => Infinity }); },
    end(part, how) {
      const plays = running.get(part)?.plays ?? [], errors: unknown[] = [];
      running.delete(part);
      for (const p of plays) try { p.end(how); } catch (error) { errors.push(error); }
      if (errors.length) throw errors[0];
    },
  };
}
