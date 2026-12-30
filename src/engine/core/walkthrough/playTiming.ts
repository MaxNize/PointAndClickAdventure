// Schritt `timing` eines Lösungswegs (FA-E-63, FA-E-64, FA-E-66, Asset-Vertrag: Zeitspiel): spielt das offene Zeitspiel wie ein Spieler, der jeden
// Schlag und jeden Ruf trifft. Am Kessel spielt playBrew.ts. Er tickt genau bis zum richtigen Zeitpunkt und schickt den Befehl dann mit `after: 0`.
import type { Command } from "../runtime/commands.ts";
import type { Timing } from "../schema/index.ts";
import { timingRoundFlag, timingSolvedFlag } from "../state/timings.ts";
import type { OpenTiming, TimingJudged } from "../timing/types.ts";
import { brewRound } from "./playBrew.ts";
import type { Player, StepResult } from "./settle.ts";
import type { TimingPlan } from "./steps.ts";

/** So viel Spielzeit bekommt eine Liste oder eine Runde höchstens. */
const MAX_MS = 300_000;
/** So lange nach dem Fehler der Figur kommt der Ruf. Die Frist ist nie kürzer als 500 ms (schema/timing.ts). */
const CALL_MS = 100;

type Press = { at: number; command: Command };
const hitAt = (at: number): Press => ({ at, command: { type: "hit", after: 0 } });

/** Klicks auf jede Pause, die zählt. Mit den ausgelassenen Schlägen kocht es so am schnellsten über. */
function offBeat({ easy }: OpenTiming, def: Timing & { kind: "beat" }, round: number): Press[] {
  const { slots, slotMs, listen, times } = def.rounds[round]!, all = [...slots.repeat(listen + times)];
  return all.flatMap((c, i) => (c === "-" && i >= listen * slots.length ? [hitAt((i * slotMs) / (easy ? def.easy.pace : 1))] : []));
}

/** Was in der laufenden Runde zu drücken ist, damit sie gelingt oder (`wrong`) überkocht. Beim Rufen genügt dafür Schweigen. */
function pressesFor(open: OpenTiming, def: Timing, wrong: boolean): Press[] {
  const { round } = open;
  if (def.kind === "beat") return wrong ? offBeat(open, def, round) : (open.beat?.beats ?? []).flatMap(({ at, counts }) => (counts ? [hitAt(at)] : []));
  return wrong || !open.call || def.kind !== "call" ? [] : [{ at: open.call.shownAt + CALL_MS, command: { type: "call", call: def.rounds[round]!.call, after: 0 } }];
}

const isOpen = ({ state }: Player, open: OpenTiming) => state.timing === open;
const isPlaying = (rt: Player, open: OpenTiming) => isOpen(rt, open) && open.phase === "play";
const isDue = (boil: readonly number[]) => boil.some((n) => n > 0);

/** Lässt Zeit vergehen, bis `done` gilt. `false`: nach `MAX_MS` immer noch nicht */
function tickUntil(rt: Player, tickMs: number, done: () => boolean): boolean {
  for (let t = 0; !done(); t += tickMs) {
    if (t >= MAX_MS) return false;
    rt.tick(tickMs);
  }
  return true;
}

const whyNot = (wrong: boolean) => (wrong ? "Sie lässt sich nicht zum Überkochen bringen" : "Sie ließ sich nicht zu Ende spielen");

/** Drückt in der laufenden Runde alles zu seiner Zeit */
function pressAll(rt: Player, open: OpenTiming, presses: readonly Press[], inRun: () => boolean, tickMs: number): void {
  for (const { at, command } of presses) {
    while (inRun() && open.at < at) rt.tick(Math.min(tickMs, at - open.at));
    if (inRun()) rt.dispatch(command);
  }
  tickUntil(rt, tickMs, () => !inRun());
}

/** Spielt die laufende Runde bis zu ihrem Ende. Zurück kommt, warum sie nicht so ausging wie gewollt. */
function playRound(rt: Player, open: OpenTiming, def: Timing, wrong: boolean, tickMs: number): string | undefined {
  const { run } = open, inRun = () => isPlaying(rt, open) && open.run === run, ends: TimingJudged["verdict"][] = [];
  const off = rt.events.on("timingJudged", ({ verdict }) => { if (verdict === "boiled" || verdict === "solved") ends.push(verdict); });
  const refused = def.kind === "heat" ? brewRound(rt, open, def, { wrong, inRun, tickMs, maxMs: MAX_MS }) : pressAll(rt, open, pressesFor(open, def, wrong), inRun, tickMs);
  off();
  return ends[0] === (wrong ? "boiled" : "solved") ? undefined : (refused ?? whyNot(wrong));
}

/** Wartet auf die nächste Runde. `closed`: Das Spiel ging vorher zu. */
function nextRound(rt: Player, open: OpenTiming, tickMs: number): Timing | "closed" | "stuck" {
  if (!tickUntil(rt, tickMs, () => !isOpen(rt, open) || isPlaying(rt, open))) return "stuck";
  return (isOpen(rt, open) && rt.content.timings.get(open.timing)?.def) || "closed";
}

/** Eine Runde nach der anderen. Zurück kommt, was nicht aufging. `boil` zählt dabei herunter. */
function playRounds(rt: Player, open: OpenTiming, boil: number[], rounds: number, tickMs: number): string | undefined {
  for (;;) {
    const def = nextRound(rt, open, tickMs), { round } = open, wrong = boil[round]! > 0;
    if (def === "stuck") return "Die nächste Runde beginnt nicht";
    if (def === "closed" || (round >= rounds && !isDue(boil))) return undefined;
    const problem = playRound(rt, open, def, wrong, tickMs);
    if (problem !== undefined) return `Runde ${round + 1}: ${problem}`;
    if (wrong) boil[round]!--;
  }
}

/** Schloss es mit Absicht (FA-E-66)? Ist die letzte gespielte Runde geschafft, darf ihr `leave` das, dann geht es mit dem nächsten Schritt `timing` weiter. */
const leftOff = ({ content, state }: Player, { timing, round }: OpenTiming, rounds: number): boolean => {
  const def = content.timings.get(timing)?.def;
  return def?.kind === "heat" && def.rounds[round]?.leave !== undefined && state.flags.has(timingRoundFlag(timing, round + 1)) && (rounds === Infinity || round + 1 >= rounds);
};

/** Das Spiel ist zu. Zurück kommt, was dabei fehlt. */
function missing(rt: Player, open: OpenTiming, boil: readonly number[], rounds: number): string | undefined {
  if (!rt.state.flags.has(timingSolvedFlag(open.timing)) && !leftOff(rt, open, rounds)) return "Es ging zu, bevor es geschafft war";
  return isDue(boil) ? "Es ist zu, „boil“ verlangt aber noch Überkochen in einer Runde, die nicht mehr kam" : undefined;
}

/** Spielt nach Plan. Ohne `rounds` bis zum Ende, danach laufen noch die Folgen (`settle`). */
export function playTiming(rt: Player, { boil, rounds = Infinity }: TimingPlan, tickMs: number): StepResult {
  const open = rt.state.timing, left = [...boil];
  if (!open) return { ok: false, message: "Kein Zeitspiel offen", error: { code: "command.timing-closed", message: "Kein Zeitspiel offen" } };
  const problem = playRounds(rt, open, left, rounds, tickMs) ?? (isOpen(rt, open) ? undefined : missing(rt, open, left, rounds));
  return problem === undefined ? { ok: true } : { ok: false, message: `Zeitspiel „${open.timing}“: ${problem}` };
}
