// Eine Runde am Kessel im Lösungsweg (FA-E-66, Asset-Vertrag: Zeitspiel): hält die Hitze wie jemand, der alle 0,9 s hinsieht, und gibt die
// richtige Zutat hinein, sobald es passt. Zum Überkochen dreht er ganz auf. Ohne Zeitdruck kocht nur über, wer Fehler macht.
import type { HeatTiming } from "../schema/index.ts";
import type { Band } from "../timing/heat.ts";
import type { OpenHeat, OpenTiming } from "../timing/types.ts";
import type { Player } from "./settle.ts";

const LOOK_MS = 900;
/** Drift je Blick, gemessen an der Höchsthitze: so schnell wird es von selbst besser, so schnell läuft sie davon */
const RISES = 0.02, RUNS = 0.05;
/** Eine Stufe genau am unteren Rand des Bereichs erreicht der Sud von unten praktisch nie, er nähert sich ihr nur. */
const NEAR = 0.001;

export type BrewRun = { /** soll überkochen */ wrong: boolean; inRun(): boolean; tickMs: number; maxMs: number };
/** Was jetzt zu tun ist. Ein Text heißt: So geht es nicht. */
type Hand = (heat: OpenHeat) => string | undefined;

/** Wohin dreht jemand die Flamme? Ist es zu kalt und wird nicht heißer, größer, sonst umgekehrt, und gegen jede schnelle Drift. */
function turn(heat: number, drift: number, { from, to }: Band): number {
  const side = heat < (from + to) / 2 ? 1 : -1, outside = heat < from || heat > to, better = drift * side;
  return (outside && better < RISES) || (!outside && better < -RUNS) ? side : 0;
}

/** Die höchste Stufe kocht über. Sie ist nur dran, wenn die darunter mit der Last der Zutaten zu kalt bleibt oder den Bereich nur streift. */
function highestFlame({ flames, rounds }: HeatTiming, { calm, band }: OpenHeat): number {
  const below = flames.at(-2)! - Math.max(0, ...rounds.map(({ load = 0 }) => load));
  return flames.length - (calm || below <= band.from + NEAR ? 1 : 2);
}

function hands(rt: Player, open: OpenTiming, def: HeatTiming) {
  const { item } = def.rounds[open.round]!;
  const flame = (now: OpenHeat, to: number) => { if (to !== now.flame) rt.dispatch({ type: "flame", to }); };
  const drop = (): string | undefined => {
    const result = item === undefined ? undefined : rt.dispatch({ type: "drop", item });
    return result?.ok === false ? `${result.error.code}: ${result.error.message}` : undefined;
  };
  return { item, flame, drop };
}

/** Spielt die Runde richtig */
function cook(rt: Player, open: OpenTiming, def: HeatTiming): Hand {
  const { flame, drop } = hands(rt, open, def);
  let last = open.heat!.heat, looked = open.at;
  return (now) => {
    if (now.ready && now.fits) return drop();
    if (open.at - looked < LOOK_MS) return undefined;
    const to = now.flame + turn(now.heat, (now.heat - last) / now.max, now.band);
    looked = open.at;
    last = now.heat;
    flame(now, Math.min(highestFlame(def, now), Math.max(0, to)));
    return undefined;
  };
}

/** Lässt es überkochen */
function spoil(rt: Player, open: OpenTiming, def: HeatTiming): Hand {
  const { item, flame, drop } = hands(rt, open, def);
  return (now) => {
    if (!now.calm) return void flame(now, now.flames - 1);
    const beside = def.calm.flames.findIndex((h) => h < now.band.from || h > now.band.to);
    if (item === undefined || beside < 0) return "Ohne Zeitdruck kocht hier nichts über";
    flame(now, beside);
    return now.ready && !now.fits ? drop() : undefined;
  };
}

/** Spielt die laufende Runde. Zurück kommt, was ihn aufhielt, wenn er es weiß. */
export function brewRound(rt: Player, open: OpenTiming, def: HeatTiming, { wrong, inRun, tickMs, maxMs }: BrewRun): string | undefined {
  const hand = (wrong ? spoil : cook)(rt, open, def);
  for (let t = 0; t < maxMs && inRun(); t += tickMs) {
    const stopped = hand(open.heat!);
    if (stopped !== undefined) return stopped;
    if (inRun()) rt.tick(tickMs);
  }
  return undefined;
}
