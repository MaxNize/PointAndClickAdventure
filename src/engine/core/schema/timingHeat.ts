// Zeitspiel der Art `heat`, das Brauen (Asset-Vertrag: Zeitspiel, FA-E-66). Hitze ist eine Zahl ab 0, die Regeln stehen in timing/heat.ts.
// Ob die Zutat einer Runde in `tray` steht und es den Gegenstand gibt, prüft der Validator.
import { z } from "zod";
import { id } from "./common.ts";
import { condition } from "./condition.ts";
import { effectList } from "./effect.ts";
import { count, ms, roundLists, timingBase } from "./timingBase.ts";

const heat = z.number().min(0), share = z.number().min(0).max(1), flames = z.array(heat).min(2).max(9);
/** Schmaler wird kein Bereich, auch nicht durch Fehler (timing/heat.ts). */
export const LEAST_BAND = 0.06;
/** So träge folgt der Sud seiner Flamme */
const slowness = ms.min(100);
const rising = (list: readonly number[]) => list.every((h, i) => i === 0 || h > list[i - 1]!);

const heatRound = z.strictObject({
  ...roundLists,
  /** Ohne Zutat hält man nur den Bereich. */
  item: id.optional(),
  /** In diesem Bereich passt die Hitze, die Grenzen zählen dazu. */
  from: heat,
  to: heat,
  /** Ohne Zutat: so lange am Stück im Bereich halten. Mit: so lange zieht sie, das zählt nur im Bereich. */
  holdMs: ms,
  /** Nimmt die Zutat dem Sud sofort */
  cools: heat.optional(),
  /** Nimmt sie jeder Flammenstufe bis zur nächsten angenommenen Zutat, negativ heizt sie nach */
  load: z.number().optional(),
  /** Gilt das nach `solved`, schließt das Spiel ungelöst. */
  leave: condition.optional(),
}).refine(({ from, to }) => to - from > LEAST_BAND - 1e-9, { path: ["to"], message: `mindestens ${LEAST_BAND} über from, schmaler wird kein Bereich` })
  .refine(({ item, cools, load }) => item !== undefined || (cools === undefined && load === undefined), { path: ["item"], message: "cools und load brauchen eine Zutat" });

const shape = z.strictObject({
  ...timingBase,
  kind: z.literal("heat"),
  /** Ab dieser Hitze kocht es über */
  max: z.number().positive(),
  /** Lauwarmer Kessel, bei jedem Öffnen und nach dem Überkochen. `flame`: Stelle in `flames` */
  start: z.strictObject({ heat, flame: z.number().int().min(0) }),
  tauMs: slowness,
  /** So lange nimmt der Kessel nach einem Fehler nichts an */
  backMs: ms,
  /** Je Stufe die Hitze, der sich der Sud nähert */
  flames,
  /** Zutaten in der Reihenfolge der Knöpfe. `early`: läuft statt eines Fehlers, wenn die Zutat in einer Zutatenrunde vor ihrer eigenen kommt */
  tray: z.array(z.strictObject({ item: id, early: effectList.optional() })).min(1).max(9),
  /** Je wahrer Bedingung wird jeder Bereich an beiden Seiten um `by` enger. */
  harder: z.strictObject({ by: z.number().positive(), when: z.array(condition).min(1).max(9) }).optional(),
  /** Solange `when` gilt, schwankt die Flamme. */
  sway: z.strictObject({
    when: condition,
    amp: z.number().positive(),
    waves: z.array(z.strictObject({ ms: slowness, part: z.number(), shift: z.number() })).min(1).max(9),
  }).optional(),
  /** Ab dem `after`-ten Überkochen. `wider`: Bereich an beiden Seiten weiter, `pace` 0,7 folgt träger, `sway` 0,5 schwankt halb so stark */
  easy: z.strictObject({ after: count, wider: heat, pace: z.number().min(0.1).max(1), sway: share }),
  /** Ohne Zeitdruck (FA-E-85): eigene Hitze je Stufe, allein kocht dort nichts über. */
  calm: z.strictObject({ flames, tauMs: slowness }),
  rounds: z.array(heatRound).min(1).max(9),
});
type Shape = z.infer<typeof shape>;
type Problem = readonly [path: (string | number)[], message: string];
/** `[stimmt es, Feld, sonst]` */
type Rule = readonly [ok: boolean, ...Problem];

const flameRules = ({ max, start, flames: hot, calm, rounds }: Shape): Rule[] => {
  const loads = rounds.map(({ load = 0 }) => load), heaviest = Math.max(0, ...loads), lightest = Math.min(0, ...loads);
  return [
    [rising(hot), ["flames"], "aufsteigend"],
    [hot.at(-1)! - heaviest > max, ["flames"], "Die höchste Stufe liegt auch abzüglich der größten load über max, sonst kocht es nie über"],
    [hot.slice(0, -1).every((h) => h - lightest < max), ["flames"], "Nur die höchste Stufe erreicht max, auch wenn eine negative load nachheizt"],
    [start.flame < hot.length, ["start", "flame"], "Diese Stufe gibt es in flames nicht"],
    [start.heat < max, ["start", "heat"], "kleiner als max"],
    [rising(calm.flames), ["calm", "flames"], "aufsteigend"],
    [calm.flames.length === hot.length, ["calm", "flames"], "gleich viele Stufen wie flames"],
    [calm.flames.every((h) => h < max), ["calm", "flames"], "alle Stufen unter max"],
  ];
};

/** Jeder Bereich ist zu erreichen: ohne Zeitdruck mit einer Stufe allein, sonst durch Nachstellen, auch mit der Last der Zutat davor. */
const roundRules = ({ max, flames: hot, calm, rounds }: Shape): Rule[] => rounds.flatMap(({ from, to, load = 0, leave }, i): Rule[] => {
  const before = rounds.slice(0, i).filter(({ item }) => item !== undefined).at(-1)?.load ?? 0, lightest = Math.min(0, load, before);
  return [
    [to <= max, ["rounds", i, "to"], "höchstens max"],
    [hot[0]! - lightest <= from, ["rounds", i, "from"], "Die kleinste Stufe liegt samt load nicht über from"],
    [calm.flames.some((h) => h > from && h < to), ["rounds", i, "from"], "Ohne Zeitdruck trifft keine Stufe aus calm.flames diesen Bereich"],
    [leave === undefined || i < rounds.length - 1, ["rounds", i, "leave"], "Nach der letzten Runde ist das Spiel ohnehin zu"],
  ];
});

/** `early` läuft nur in einer Runde mit anderer Zutat vor der eigenen. Woanders käme es nie: ohne eigene Runde ist die Zutat immer ein Fehler. */
const earlyRules = ({ tray, rounds }: Shape): Rule[] => {
  const first = rounds.findIndex(({ item }) => item !== undefined);
  return tray.map(({ item, early }, i): Rule => [
    early === undefined || rounds.findIndex((r) => r.item === item) > first,
    ["tray", i, "early"], "Läuft nie: Die Zutat braucht eine eigene Runde und davor eine Runde mit anderer Zutat",
  ]);
};

export const heatTiming = shape.superRefine((def, ctx) => {
  for (const [ok, path, message] of [...flameRules(def), ...roundRules(def), ...earlyRules(def)]) if (!ok) ctx.addIssue({ code: "custom", path, message });
});
export type HeatTiming = z.infer<typeof heatTiming>;
