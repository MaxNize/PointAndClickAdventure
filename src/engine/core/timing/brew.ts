// Eine Runde am Kessel (FA-E-66). Der Topf lebt über die Runden, neu ist er nur beim Öffnen und nach dem Überkochen. Gerechnet wird in
// Stücken von höchstens 10 ms und nur bis zum Ende der Runde oder bis es überkocht, deshalb ist das Ergebnis bei jeder Bildrate gleich.
import type { Condition, Effect, HeatTiming } from "../schema/index.ts";
import { timingRoundFlag } from "../state/timings.ts";
import type { Attempt } from "./attempt.ts";
import { bandOf, boils, judgeDrop, stepHeat, swayAt, type Heat, type HeatRules, type Mood } from "./heat.ts";
import type { OpenTiming } from "./types.ts";

/** Längstes Stück (ms) */
const PIECE = 10;

/** `at`: Spielzeit am Topf, `openAt`: ab dann nimmt er wieder etwas an */
export type Pot = { heat: Heat; at: number; openAt: number };
export const createPot = ({ start: { heat, flame } }: HeatTiming): Pot => ({ heat: { heat, flame, load: 0 }, at: 0, openAt: 0 });

/** Was die Runde von außen braucht, jedes Mal neu gelesen */
export type Around = { readonly easy: boolean; /** Ohne Zeitdruck */ calm(): boolean; holds(cond: Condition): boolean };

const rulesOf = (def: HeatTiming, calm: boolean): HeatRules => ({
  ...(calm ? def.calm : def), max: def.max, easy: def.easy, tighter: def.harder?.by ?? 0, sway: def.sway ?? { amp: 0, waves: [] },
});
const moodOf = ({ harder, sway }: HeatTiming, { easy, calm, holds }: Around): Mood => ({
  easy, restless: !calm() && sway !== undefined && holds(sway.when), mistakes: calm() ? 0 : (harder?.when.filter(holds).length ?? 0),
});

/** Runde `n` ab 0 */
export function brewAttempt(def: HeatTiming, n: number, pot: Pot, around: Around): Attempt {
  const round = def.rounds[n]!, { item: wanted, holdMs, cools = 0, load = 0 } = round;
  // Neuer Inhalt (FA-DEV-08) kann weniger Stufen haben, als eingestellt sind.
  pot.heat = { ...pot.heat, flame: Math.min(pot.heat.flame, def.flames.length - 1) };
  /** `held`: so lange passt es schon am Stück, ohne Zutat. `pull`: was gerade zieht */
  let held = 0, pull: { readonly item: string; left: number } | undefined, done = false, last = 0, spare = 0;

  const now = () => { const rules = rulesOf(def, around.calm()), mood = moodOf(def, around); return { rules, mood, band: bandOf(round, rules, mood) }; };
  const over = () => boils(pot.heat, def);
  const isReady = () => wanted !== undefined && !pull && !done && pot.at >= pot.openAt;
  const used = () => [...def.rounds.flatMap(({ item }, i) => (item !== undefined && around.holds({ flag: timingRoundFlag(def.id, i + 1) }) ? [item] : [])), ...(pull && !done ? [pull.item] : [])];

  /** `ms` sind vorbei. Ohne Zutat zählt nur am Stück, eine Zutat wartet, solange es nicht passt. */
  function count(ms: number, fits: boolean): void {
    if (wanted === undefined) { held = fits ? held + ms : 0; done = fits && held >= holdMs; }
    if (pull && fits) { pull.left -= ms; done = pull.left <= 0; }
  }
  const missing = () => (wanted === undefined ? holdMs - held : (pull?.left ?? 0));

  function look(): OpenTiming["heat"] {
    const { rules, mood, band } = now(), { heat, flame } = pot.heat;
    return {
      heat, band, fits: judgeDrop(heat, band) === "hit", max: def.max, flame, flames: def.flames.length, sway: swayAt(pot.at, rules, mood), calm: around.calm(),
      pulls: pull && !done ? { item: pull.item, left: pull.left / holdMs } : undefined, ready: isReady(), used: used(),
    };
  }

  return {
    get done() { return done; },
    get over() { return over(); },
    get spare() { return spare; },
    look: () => ({ heat: look() }),
    pass(nowMs) {
      const { rules, mood, band } = now(), fits = () => judgeDrop(pot.heat.heat, band) === "hit";
      let left = nowMs - last;
      while (left > 0 && !done && !over()) {
        const rest = fits() ? missing() : 0, ms = Math.min(PIECE, left, rest > 0 ? rest : PIECE);
        pot.heat = stepHeat(pot.heat, pot.at, ms, rules, mood);
        pot.at += ms;
        left -= ms;
        count(ms, fits());
      }
      if (over()) pull = undefined;
      last = nowMs - left;
      spare = left;
      return 0;
    },
    press(_, item = "") {
      if (!isReady() || used().includes(item)) return "ignored";
      if (item !== wanted || judgeDrop(pot.heat.heat, now().band) === "miss") { pot.openAt = pot.at + def.backMs; return "miss"; }
      const calm = around.calm();
      if (!calm) pot.heat = { ...pot.heat, heat: Math.max(0, pot.heat.heat - cools), load };
      pull = { item, left: calm ? 0 : holdMs };
      done = pull.left <= 0;
      return "hit";
    },
    early(item): readonly Effect[] | undefined {
      return isReady() && def.rounds.findIndex((r) => r.item === item) > n ? def.tray.find((t) => t.item === item)?.early : undefined;
    },
    flame(to) { pot.heat = { ...pot.heat, flame: to }; },
    relax() {
      pot.heat = { ...pot.heat, load: 0 };
      if (pull) done = true;
    },
  };
}
