// Flags, die der Kern selbst führt (Zähler, Waage, Sanduhr, Brett, Schrittrunde, Zeitspiel), mit den Stellen, an denen er sie setzt und löscht. Dazu Verweise und
// Effektlisten aus den Dateien dieser Arten. Aufgerufen am Ende von `collectUses` (references.ts), wenn alle Stellen bekannt sind.
import type { Board, HeatTiming } from "../schema/index.ts";
import { boardFlags, layFlags, wrongFlags } from "../state/boards.ts";
import { onFlag, runsFlag, tenthFlags } from "../state/clocks.ts";
import { counterFlags } from "../state/counters.ts";
import { figuresOf, roundAtFlag, roundFlags, seenFlag, spotsOf, steppedFlags, taskFlag } from "../state/rounds.ts";
import { equalFlag, onScaleFlag, overFlag } from "../state/scales.ts";
import { timingCalmFlag, timingFaultFlags, timingFlags, timingRoundFlags } from "../state/timings.ts";
import { boardLists, roundLists, timingLists } from "./laterLists.ts";
import type { ContentIndex, RoundEntry } from "./load.ts";
import { at, ref, walkCondition, walkEffects, type At, type FlagSite, type Uses } from "./uses.ts";

type Start = (file: string) => At;

/**
 * Handlungszähler (FA-E-69): Seine Flags setzt und löscht der Kern an jeder Stelle mit `advance` bzw. `resetCounter`. So wissen es
 * alle, die nach Flags fragen: Validator, Inhaltsgraph und das Anpassen alter Spielstände.
 */
function collectCounters(content: ContentIndex, uses: Uses, start: Start) {
  for (const { def, file } of content.counters.values()) {
    ref(at(start(file), "figure"), "character", def.figure);
    walkEffects(def.arrived, at(start(file), "arrived"));
  }
  for (const { type, counter, file, where } of uses.counts) {
    const def = content.counters.get(counter)?.def;
    const sites = type === "advance" ? uses.flagsSet : uses.flagsCleared;
    if (def) sites.push(...counterFlags(def).map((flag): FlagSite => ({ flag, file, where, via: "counter" })));
  }
}

/** Flags der Waage (FA-E-67), die der Kern an einer Stelle setzen oder löschen kann. Herunternehmen macht eine Waage nie zu schwer. */
function weighedFlags({ type, scale, item }: Uses["weighed"][number], items: readonly string[]): { set: string[]; cleared: string[] } {
  const on = (item === undefined ? items : [item]).map((i) => onScaleFlag(scale, i)), equal = equalFlag(scale), over = overFlag(scale);
  if (type === "putOn") return { set: [...on, equal, over], cleared: [equal] };
  return { set: type === "takeOff" ? [equal] : [], cleared: [...on, equal, over] };
}

/** Waagen (FA-E-67), nach demselben Muster wie die Zähler. `clearScale` gibt außerdem jeden Gegenstand der Waage zurück. */
function collectScales(content: ContentIndex, uses: Uses, start: Start) {
  for (const { def, file } of content.scales.values()) {
    for (const item of Object.keys(def.values)) ref(at(start(file), `values.${item}`), "item", item);
    walkEffects(def.balanced, at(start(file), "balanced"));
    walkEffects(def.tooMuch, at(start(file), "tooMuch"));
  }
  for (const site of uses.weighed) {
    const { file, where } = site, items = Object.keys(content.scales.get(site.scale)?.def.values ?? {});
    const { set, cleared } = weighedFlags(site, items), here = (flag: string): FlagSite => ({ flag, file, where, via: "scale" });
    uses.flagsSet.push(...set.map(here));
    uses.flagsCleared.push(...cleared.map(here));
    if (site.type === "clearScale") for (const item of items) ref({ uses, file, where }, "item", item, "takeOff");
  }
}

/** Sanduhren (FA-E-65), nach demselben Muster: Was der Kern zwischen Start und Ablauf setzt, zählt zu `startClock`. */
function collectClocks(content: ContentIndex, uses: Uses, start: Start) {
  for (const { def, file } of content.clocks.values()) walkEffects(def.elapsed, at(start(file), "elapsed"));
  for (const { type, clock, file, where } of uses.timed) {
    if (!content.clocks.has(clock)) continue;
    const here = (flag: string): FlagSite => ({ flag, file, where, via: "clock" }), running = [onFlag(clock), runsFlag(clock)], tenths = tenthFlags(clock);
    if (type === "startClock") uses.flagsSet.push(...[...running, ...tenths].map(here));
    uses.flagsCleared.push(...(type === "startClock" ? tenths : running).map(here));
  }
}

/** Flags, die der Kern am offenen Brett (FA-E-68) oder mit `resetBoard` löschen kann. „Gelöst“ fällt nur mit `resetBoard`. */
const clearedFlags = (type: Uses["boards"][number]["type"], def: Board): string[] =>
  type === "resetBoard" ? boardFlags(def) : [...layFlags(def), ...(def.rule !== "plan" && def.limit?.reset ? wrongFlags(def) : [])];

/** Bretter (FA-E-68), nach demselben Muster: Was der Kern am offenen Brett setzt und löscht, zählt zu `openBoard`. */
function collectBoards(content: ContentIndex, uses: Uses, start: Start) {
  for (const { def, file } of content.boards.values()) {
    if (def.rule === "plan") for (const [piece, p] of Object.entries(def.pieces)) walkCondition(p.if, at(start(file), `pieces.${piece}.if`));
    else walkCondition(def.needs?.if, at(start(file), "needs.if"));
    for (const [where, list] of boardLists(def)) walkEffects(list, at(start(file), where));
  }
  for (const { type, board, file, where } of uses.boards) {
    const def = content.boards.get(board)?.def, here = (flag: string): FlagSite => ({ flag, file, where, via: "board" });
    if (!def) continue;
    if (type === "openBoard") uses.flagsSet.push(...boardFlags(def).map(here));
    uses.flagsCleared.push(...clearedFlags(type, def).map(here));
  }
}

/** Verweise einer Schrittrunde und ihre Plätze (roundPlaces.ts): Der Eintrag, aus dem sie entstehen, liest die Flags der Punkte. */
function collectRound(content: ContentIndex, { def, file }: RoundEntry, a: At) {
  ref(at(a, "room"), "room", def.room);
  figuresOf(def).forEach((figure, i) => ref(at(a, def.rule === "walk" ? "figure" : `figures.${i}.figure`), "character", figure));
  for (const [where, list] of roundLists(def)) walkEffects(list, at(a, where));
  if (def.rule === "post") a.uses.flagsSet.push({ flag: seenFlag(def.id), file, where: "spotted", via: "round" });
  const room = content.rooms.get(def.room);
  (room?.written ?? room?.def)?.characters?.forEach(({ character }, i) => {
    if (figuresOf(def).includes(character)) a.uses.flagsRead.push(...spotsOf(def).map(({ id }): FlagSite => ({ flag: roundAtFlag(def.id, character, id), file: room!.file, where: `characters.${i}`, via: "round" })));
  });
}

/** Flags, die ein Schritt löschen kann: Die Figur geht weiter, eine Aufgabe wird fertig. */
const PASSING = /^round\.[^.]+\.(?:at|task|work)\./;

/** Schrittrunden (FA-E-71, FA-E-72), nach demselben Muster. `resetRound` löscht alles. */
function collectRounds(content: ContentIndex, uses: Uses, start: Start) {
  for (const entry of content.rounds.values()) collectRound(content, entry, start(entry.file));
  for (const { type, round, task, file, where } of uses.rounds) {
    const def = content.rounds.get(round)?.def, here = (flag: string): FlagSite => ({ flag, file, where, via: "round" });
    if (!def) continue;
    if (type === "startTask" && Object.hasOwn(def.tasks, task!)) uses.flagsSet.push(here(taskFlag(round, task!)));
    if (type === "stepRound") uses.flagsSet.push(...steppedFlags(def).map(here));
    if (type !== "startTask") uses.flagsCleared.push(...roundFlags(def).filter((f) => type === "resetRound" || PASSING.test(f)).map(here));
  }
}

/** Brauen (FA-E-66): Zutaten und Bedingungen. Ob die Zutat einer Runde in `tray` steht, prüft timingChecks.ts. */
function collectBrewing({ tray, harder, sway, rounds }: HeatTiming, a: At) {
  tray.forEach(({ item }, i) => ref(at(a, `tray.${i}.item`), "item", item, "drop"));
  harder?.when.forEach((cond, i) => walkCondition(cond, at(a, `harder.when.${i}`)));
  walkCondition(sway?.when, at(a, "sway.when"));
  rounds.forEach(({ leave }, i) => walkCondition(leave, at(a, `rounds.${i}.leave`)));
}

/**
 * Zeitspiele (FA-E-63, FA-E-64, FA-E-66), nach demselben Muster. Nur `restart: "all"` nimmt geschaffte Runden zurück. Fehler und
 * ruhiger Kessel gelten beim Brauen bis zum Ende.
 */
function collectTimings(content: ContentIndex, uses: Uses, start: Start) {
  for (const { def, file } of content.timings.values()) {
    if (def.kind === "heat") collectBrewing(def, start(file));
    else ref(at(start(file), "calm"), "dialog", def.calm);
    for (const [where, list] of timingLists(def)) walkEffects(list, at(start(file), where));
  }
  for (const { timing, file, where } of uses.timings) {
    const def = content.timings.get(timing)?.def, here = (flag: string): FlagSite => ({ flag, file, where, via: "timing" });
    if (!def) continue;
    uses.flagsSet.push(...timingFlags(def).map(here));
    const cleared = [...(def.restart === "all" ? timingRoundFlags(def) : []), ...timingFaultFlags(def), ...(def.kind === "heat" ? [timingCalmFlag(def.id)] : [])];
    uses.flagsCleared.push(...cleared.map(here));
  }
}

export function collectEngineFlags(content: ContentIndex, uses: Uses, start: Start) {
  collectCounters(content, uses, start);
  collectScales(content, uses, start);
  collectClocks(content, uses, start);
  collectBoards(content, uses, start);
  collectRounds(content, uses, start);
  collectTimings(content, uses, start);
}
