// Flags, die der Kern selbst führt (Zähler, Waage, Sanduhr, Brett), mit den Stellen, an denen er sie setzt und löscht. Dazu Verweise und
// Effektlisten aus den Dateien dieser Arten. Aufgerufen am Ende von `collectUses` (references.ts), wenn alle Stellen bekannt sind.
import type { Board } from "../schema/index.ts";
import { boardFlags, layFlags, wrongFlags } from "../state/boards.ts";
import { onFlag, runsFlag, tenthFlags } from "../state/clocks.ts";
import { counterFlags } from "../state/counters.ts";
import { equalFlag, onScaleFlag, overFlag } from "../state/scales.ts";
import { boardLists } from "./laterLists.ts";
import type { ContentIndex } from "./load.ts";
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
  type === "resetBoard" ? boardFlags(def) : [...layFlags(def), ...(def.limit?.reset ? wrongFlags(def) : [])];

/** Bretter (FA-E-68), nach demselben Muster: Was der Kern am offenen Brett setzt und löscht, zählt zu `openBoard`. */
function collectBoards(content: ContentIndex, uses: Uses, start: Start) {
  for (const { def, file } of content.boards.values()) {
    walkCondition(def.needs?.if, at(start(file), "needs.if"));
    for (const [where, list] of boardLists(def)) walkEffects(list, at(start(file), where));
  }
  for (const { type, board, file, where } of uses.boards) {
    const def = content.boards.get(board)?.def, here = (flag: string): FlagSite => ({ flag, file, where, via: "board" });
    if (!def) continue;
    if (type === "openBoard") uses.flagsSet.push(...boardFlags(def).map(here));
    uses.flagsCleared.push(...clearedFlags(type, def).map(here));
  }
}

export function collectEngineFlags(content: ContentIndex, uses: Uses, start: Start) {
  collectCounters(content, uses, start);
  collectScales(content, uses, start);
  collectClocks(content, uses, start);
  collectBoards(content, uses, start);
}
