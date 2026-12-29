// Ablauf eines Zeitspiels (FA-E-63, FA-E-64): je Runde `before`, spielen, dann `solved` oder `boiled`. Zeit kommt nur aus `tick`, eine
// Uhr kennt der Kern nicht. Die Listen laufen in einem eigenen Läufer, währenddessen ruht die Wertung. Ist alles geschafft, schließt das
// Spiel zuerst, dann laufen seine Folgen: So trifft nie ein Gespräch oder Raumwechsel auf ein offenes Spiel.
import { dialogAt } from "../dialog/startDialog.ts";
import type { EffectRunner } from "../effects/runner.ts";
import type { EffectContext } from "../effects/types.ts";
import type { Effect, Timing } from "../schema/index.ts";
import { boiledCount, firstOpenRound, timingBoiledFlag, timingRoundFlag, timingRoundFlags, timingSolvedFlag } from "../state/timings.ts";
import { createAttempt } from "./attempt.ts";
import { addFault, type Verdict } from "./beat.ts";
import type { OpenTiming, TimingJudged } from "./types.ts";

type Open = Pick<EffectContext, "state" | "events">;

export type TimingSession = {
  readonly view: OpenTiming;
  /** Regeln der laufenden Runde. Neuer Inhalt gilt ab dem nächsten Versuch (FA-DEV-08). */
  readonly def: Timing;
  /** Schlag oder, mit `name`, Ruf. `after`: ms seit dem letzten Tick. Außerhalb von `play` ohne Wirkung */
  press(after: number, name?: string): void;
  /** Noch einmal einsteigen nach einer Unterbrechung. Kostet nichts, Fehler bleiben. */
  recue(): void;
  /** Schließt und erzählt den Rest im Gespräch `calm`, danach gilt alles als geschafft (FA-E-85). */
  calm(): void;
  /** Wie `Blocker.advance`: übrige Zeit, sobald das Spiel zu ist und seine Folgen fertig sind */
  advance(dtMs: number): number | undefined;
};

/** Schließt das offene Zeitspiel. Rückgabe: ob eines offen war. Eine Liste, die noch läuft, kommt zu Ende. */
export function shutTiming({ state, events }: Open): boolean {
  if (!state.timing) return false;
  const { timing } = state.timing;
  state.timing = undefined;
  events.emit("timingClosed", { timing });
  return true;
}

/** Beginnt bei der ersten offenen Runde. Sind alle geschafft und nur das Ende fehlt, öffnet nichts, und die Folgen laufen gleich. */
export function createSession(ctx: EffectContext, first: Timing, sub: EffectRunner): TimingSession {
  const { state, world, events } = ctx, { id } = first;
  const load = () => ctx.content.timings.get(id)?.def, isEasy = () => foam.boiled >= def.easy.after;
  const isOpen = () => state.timing === view, inPlay = () => isOpen() && phase === "play";
  const tried = new Set<number>();
  let def = first, foam = { faults: 0, boiled: boiledCount(first, state.flags) }, round = firstOpenRound(first, state.flags);
  let phase: OpenTiming["phase"] = "before", run = 0, now = 0, attempt = createAttempt(first, Math.min(round, first.rounds.length - 1), isEasy());
  const view: OpenTiming = {
    timing: id,
    get kind() { return def.kind; },
    get round() { return round; },
    get phase() { return phase; },
    get run() { return run; },
    get at() { return now; },
    get faults() { return foam.faults; },
    get easy() { return isEasy(); },
    get beat() { return attempt.look(now).beat; },
    get call() { return attempt.look(now).call; },
  };
  const judged = (verdict: TimingJudged["verdict"], beat?: number) => events.emit("timingJudged", { timing: id, round, verdict, ...(beat !== undefined && { beat }) });
  const play = (list: OpenTiming["phase"], effects: readonly Effect[] = []) => { phase = list; sub.run(effects); };

  /** Alles geschafft. In der ruhigen Fassung fehlen noch die Flags der übersprungenen Runden. */
  function finish(): void {
    def = load() ?? def;
    for (const flag of [...timingRoundFlags(def), timingSolvedFlag(id)]) world.setFlag(flag);
    shutTiming(ctx);
    sub.run(def.solved);
  }
  /** Beginnt Runde `n`, nach dem letzten Versuch in neuer Fassung. `before` läuft nur vor dem ersten. */
  function begin(n: number): void {
    def = load() ?? def;
    run++; // Auch vor dem bloßen Ende: `advance` beginnt nur bei 0.
    if (n >= def.rounds.length) return finish();
    round = n;
    attempt = createAttempt(def, n, isEasy());
    now = 0;
    const before = tried.has(n) ? [] : def.rounds[n]!.before;
    tried.add(n);
    play("before", before);
  }
  function fault(): void {
    foam = addFault(foam, def.foam);
    if (foam.faults > 0) return judged("miss");
    // Vor der Liste, damit sie schon weiß, zum wievielten Mal es überkocht.
    if (foam.boiled <= def.easy.after) world.setFlag(timingBoiledFlag(id, foam.boiled));
    if (def.restart === "all") for (const flag of timingRoundFlags(def)) world.setFlag(flag, false);
    judged("boiled");
    play("boiled", [...def.boiled, ...(def.rounds[round]!.boiled ?? [])]);
  }
  function won(): void {
    foam = { ...foam, faults: 0 };
    world.setFlag(timingRoundFlag(id, round + 1));
    judged("solved");
    play("solved", def.rounds[round]!.solved);
  }
  /** Endlose Zeit (Vorspulen) zählt nicht: Gelöst wird nichts von selbst. */
  function pass(dtMs: number): void {
    now += dtMs === Infinity ? 0 : dtMs;
    // Kocht es über, verfallen die übrigen Fehler eines langen Bilds.
    for (let missed = attempt.pass(now); missed > 0 && inPlay(); missed--) fault();
    if (inPlay() && attempt.done) won();
  }
  /** Die Liste der Phase ist fertig. */
  function next(): void {
    if (phase === "before") phase = "play";
    else if (phase === "solved") begin(round + 1);
    else begin(def.restart === "all" ? 0 : round);
  }
  /** Lässt der laufenden Liste Zeit. Zurück kommt, was übrig ist, sobald sie fertig ist. */
  function listRest(dtMs: number): number | undefined {
    if (dtMs > 0) return sub.tick(dtMs);
    sub.run([]);
    return sub.busy ? undefined : 0;
  }
  function settle(verdict: Verdict, atMs: number): void {
    if (verdict === "miss") fault();
    if (verdict === "hit") judged("hit", attempt.nearest?.(atMs));
    if (inPlay() && attempt.done) won();
  }

  return {
    view,
    get def() { return def; },
    press(after, name) { if (inPlay()) settle(attempt.press(now + after, name), now + after); },
    recue() {
      if (!inPlay()) return;
      attempt = attempt.recue(now);
      now = 0;
      run++;
    },
    calm() {
      // Ist die Runde schon geschafft, geht es an der nächsten weiter, nach der letzten ganz ohne Gespräch.
      const talk = def.rounds[phase === "solved" ? round + 1 : round], { calm } = def;
      sub.fastForward();
      shutTiming(ctx);
      if (talk) sub.runTask(dialogAt(calm, talk.calm));
      sub.runTask(finish);
    },
    advance(dtMs) {
      if (run === 0) begin(round);
      if (isOpen() && !load()) shutTiming(ctx); // Neuer Inhalt ohne dieses Spiel
      for (let left = dtMs; ; next()) {
        if (inPlay()) { pass(left); left = 0; }
        if (inPlay()) return undefined;
        const rest = listRest(left);
        if (rest === undefined || !isOpen()) return rest;
        left = rest;
      }
    },
  };
}
