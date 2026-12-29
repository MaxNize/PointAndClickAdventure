// Prüfungen über Dateien hinweg (NF-V-01): content.ref-missing, content.animation-missing und content.flag-never-set
// (Asset-Vertrag: Aktionen).
// Dazu Plätze, die nie gelten (room.character-shadowed, FA-E-49).
// `collectUses` und `neverSetFlags` nutzt auch der Inhaltsgraph (FA-DEV-12).
import type { Character, ContentError, Item, Recipe, Room } from "../schema/index.ts";
import { onFlag, runsFlag, tenthFlags } from "../state/clocks.ts";
import { counterFlags } from "../state/counters.ts";
import { equalFlag, onScaleFlag, overFlag } from "../state/scales.ts";
import type { ContentIndex, RoomEntry } from "./load.ts";
import { at, emptyUses, ref, walkCondition, walkEffects, walkTarget, type At, type FlagSite, type RefKind, type Uses } from "./uses.ts";

function walkRoom(room: Room, a: At) {
  walkEffects(room.onEnter, at(a, "onEnter"));
  for (const [name, h] of Object.entries(room.hotspots ?? {})) {
    const ha = at(a, `hotspots.${name}`);
    walkTarget(h, ha, h.useItem, "useItem");
    if (h.exit) {
      ref(at(ha, "exit"), "room", h.exit.room);
      a.uses.spawns.push({ room: h.exit.room, spawn: h.exit.spawn, file: a.file, where: `${ha.where}.exit` });
      walkCondition(h.exit.if, at(ha, "exit.if"));
      walkEffects(h.exit.else, at(ha, "exit.else"));
    }
  }
  for (const [name, p] of Object.entries(room.parts ?? {})) walkCondition(p.visibleIf, at(a, `parts.${name}.visibleIf`));
  room.items?.forEach((p, i) => {
    ref(at(a, `items.${i}`), "item", p.item, "placed");
    walkTarget(p, at(a, `items.${i}`));
  });
  room.characters?.forEach((p, i) => {
    ref(at(a, `characters.${i}`), "character", p.character);
    walkTarget(p, at(a, `characters.${i}`), p.give, "give");
  });
  // Props (FA-E-27): Verweis auf die Prop-ID, Flags aus visibleIf zählen für content.flag-never-set.
  room.props?.forEach((p, i) => {
    ref(at(a, `props.${i}`), "prop", p.prop);
    walkCondition(p.visibleIf, at(a, `props.${i}.visibleIf`));
  });
}

/** Kombinationen (FA-G-11): Schlüssel ist eine Gegenstands-ID, dazu die Effekte. Der Besitzer liest mit. Dazu das Buch (FA-E-78). */
function walkItem(item: Item, a: At) {
  for (const other of Object.keys(item.combine ?? {})) ref(at(a, other), "item", item.id, "combine");
  walkTarget({}, a, item.combine, "combine");
  ref({ ...a, where: "book" }, "book", item.book);
}

/** Ersatzname (FA-E-48): Bis wann er gilt, ist eine gelesene Bedingung. */
const walkCharacter = ({ unknown }: Character, a: At) => walkCondition(unknown?.until, at(a, "unknown.until"));

/** Rezept (FA-G-01): Das Ergebnis ist eine Herkunft des Gegenstands, der Meilenstein ein gelesenes Flag. */
function walkRecipe(recipe: Recipe, a: At) {
  ref(at(a, "result"), "item", recipe.result, "craft");
  walkCondition({ flag: recipe.unlockedBy }, at(a, "unlockedBy"));
}

/**
 * Handlungszähler (FA-E-69): Seine Flags setzt und löscht der Kern an jeder Stelle mit `advance` bzw. `resetCounter`. So wissen es
 * alle, die nach Flags fragen: Validator, Inhaltsgraph und das Anpassen alter Spielstände.
 */
function collectCounters(content: ContentIndex, uses: Uses, start: (file: string) => At) {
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
function collectScales(content: ContentIndex, uses: Uses, start: (file: string) => At) {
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
function collectClocks(content: ContentIndex, uses: Uses, start: (file: string) => At) {
  for (const { def, file } of content.clocks.values()) walkEffects(def.elapsed, at(start(file), "elapsed"));
  for (const { type, clock, file, where } of uses.timed) {
    if (!content.clocks.has(clock)) continue;
    const here = (flag: string): FlagSite => ({ flag, file, where, via: "clock" }), running = [onFlag(clock), runsFlag(clock)], tenths = tenthFlags(clock);
    if (type === "startClock") uses.flagsSet.push(...[...running, ...tenths].map(here));
    uses.flagsCleared.push(...(type === "startClock" ? tenths : running).map(here));
  }
}

/**
 * Es gilt der erste sichtbare Eintrag einer Figur (FA-E-49). Hinter einem Eintrag ohne `visibleIf` kommt deshalb kein
 * weiterer derselben Figur je an die Reihe. Gemeldet je verdecktem Eintrag.
 */
function shadowedErrors({ def, file }: RoomEntry): ContentError[] {
  const list = def.characters ?? [];
  return list.flatMap(({ character }, i) => {
    const before = list.findIndex((p) => p.character === character && p.visibleIf === undefined);
    if (before < 0 || before >= i) return [];
    return [{ code: "room.character-shadowed", file, message: `characters.${i}: Platz von „${character}“ gilt nie, weil characters.${before} kein visibleIf hat. Eintrag ohne visibleIf ans Ende stellen` }];
  });
}

/** Alle Verweise und Flag-Fundstellen der Inhalte, in fester Reihenfolge (Raum, Figur, Dialog, Sequenz, Gegenstand, Rezept, Zähler, Waage, Sanduhr). */
export function collectUses(content: ContentIndex): Uses {
  const uses = emptyUses();
  const start = (file: string): At => ({ uses, file, where: "" });
  if (content.game) ref(at(start("content/game.json"), "player"), "character", content.game.player);
  for (const [, r] of content.rooms) walkRoom(r.def, start(r.file));
  for (const [, c] of content.characters) walkCharacter(c.def, start(c.file));
  for (const [id, d] of content.dialogs) {
    const a = start(`content/dialogs/${id}.json`);
    for (const [nid, n] of Object.entries(d.nodes)) {
      n.lines.forEach((l, i) => l.speaker !== "player" && ref(at(a, `nodes.${nid}.lines.${i}.speaker`), "character", l.speaker));
      walkEffects(n.effects, at(a, `nodes.${nid}.effects`));
      n.options?.forEach((o, i) => {
        walkCondition(o.if, at(a, `nodes.${nid}.options.${i}.if`));
        walkCondition(o.lockedIf, at(a, `nodes.${nid}.options.${i}.lockedIf`));
        walkEffects(o.effects, at(a, `nodes.${nid}.options.${i}.effects`));
      });
    }
  }
  for (const [id, c] of content.cutscenes) walkEffects(c.steps, at(start(`content/cutscenes/${id}.json`), "steps"));
  for (const [, i] of content.items) walkItem(i.def, at(start(i.file), "combine"));
  for (const [, r] of content.recipes) walkRecipe(r.def, start(r.file));
  collectCounters(content, uses, start);
  collectScales(content, uses, start);
  collectClocks(content, uses, start);
  return uses;
}

const NAMES: Record<RefKind, string> = { room: "Raum", character: "Figur", item: "Gegenstand", dialog: "Dialog", cutscene: "Zwischensequenz", prop: "Prop", counter: "Handlungszähler", scale: "Waage", book: "Buch", clock: "Sanduhr" };
const TAKEN = /^item\.[^.]+\.[^.]+\.taken$/;

/** Lesestellen von Flags, die kein `setFlag` setzt. `item.<raum>.<gegenstand>.taken` setzt `pickUp` selbst. */
export function neverSetFlags(uses: Uses): FlagSite[] {
  const set = new Set(uses.flagsSet.map((f) => f.flag));
  return uses.flagsRead.filter((f) => !set.has(f.flag) && !TAKEN.test(f.flag));
}

/** Fehlermeldung für `playAnimation` auf eine Animation, die `animations.json` der Figur nicht hat, sonst undefined. */
function missingAnimation(content: ContentIndex, a: Uses["animations"][number]): string | undefined {
  const id = a.character ?? content.game?.player;
  const character = id === undefined ? undefined : content.characters.get(id);
  // Fehlt die Figur selbst, meldet das schon content.ref-missing.
  if (!id || !character || character.animations?.[a.animation]) return undefined;
  const who = a.character === undefined ? `Spielfigur „${id}“` : `Figur „${id}“`;
  return `${a.where}: ${who} hat keine Animation „${a.animation}“ in animations.json`;
}

export function referenceErrors(content: ContentIndex): ContentError[] {
  const uses = collectUses(content);
  const known: Record<RefKind, { has(id: string): boolean }> = {
    room: content.rooms, character: content.characters, item: content.items, dialog: content.dialogs, cutscene: content.cutscenes,
    prop: content.props, counter: content.counters, scale: content.scales, book: content.books, clock: content.clocks,
  };
  const errors: ContentError[] = [];
  const add = (code: string, file: string, message: string) => errors.push({ code, file, message });
  for (const r of uses.refs)
    if (!known[r.kind].has(r.id)) add("content.ref-missing", r.file, `${r.where}: ${NAMES[r.kind]} „${r.id}“ gibt es nicht`);
  for (const s of uses.spawns) {
    const room = content.rooms.get(s.room);
    if (room && !room.def.spawns[s.spawn]) add("content.ref-missing", s.file, `${s.where}: Spawn „${s.spawn}“ gibt es in „${s.room}“ nicht`);
  }
  for (const a of uses.animations) {
    const message = missingAnimation(content, a);
    if (message) add("content.animation-missing", a.file, message);
  }
  for (const f of neverSetFlags(uses)) add("content.flag-never-set", f.file, `${f.where}: Flag „${f.flag}“ wird nirgends gesetzt`);
  for (const [, room] of content.rooms) errors.push(...shadowedErrors(room));
  return errors;
}
