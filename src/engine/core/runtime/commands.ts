// Befehle an den Kern (FA-E-07, Engine-Konzept: Befehle und Ereignisse). Die Darstellung übersetzt Eingaben in
// Befehle. Jeder Befehl wird mit Zod geprüft und läuft über einen Handler je Typ (Modulschnitt: Registry statt switch).
// Neue Befehle: Schema in `command` ergänzen, Handler in `HANDLERS` eintragen.
import { z } from "zod";
import { closeBoard, confirmBoard, placePiece, turnPiece } from "../board/commands.ts";
import { closeBook, readItem, turnPage } from "../books/book.ts";
import type { ContentIndex } from "../content/load.ts";
import { chooseOption } from "../dialog/session.ts";
import { exit } from "../effects/room/exit.ts";
import type { EffectRunner } from "../effects/runner.ts";
import type { Approach } from "../interaction/approach.ts";
import { interact } from "../interaction/interact.ts";
import { combine, inspect } from "../interaction/items/combine.ts";
import { craft } from "../interaction/items/craft.ts";
import { applyItem } from "../interaction/items/useItem.ts";
import { VERBS } from "../interaction/targets.ts";
import { load, save } from "../save/commands.ts";
import type { SaveStore } from "../save/saveStore.ts";
import { point } from "../schema/common.ts";
import type { Effect } from "../schema/index.ts";
import { calmTiming, callTiming, dropTiming, flameTiming, hitTiming, leaveTiming, recueTiming } from "../timing/commands.ts";
import type { EngineEvents, EventBus, RuntimeError } from "./events.ts";
import { planWalk } from "./movement.ts";
import type { GameState } from "./state.ts";

/** Zeitpunkt einer Eingabe im Zeitspiel: ms seit dem letzten `tick`, negativ für davor */
const after = z.number().min(-250).max(300);

export const command = z.discriminatedUnion("type", [
  /** Spielfigur läuft zum Punkt in viewBox-Einheiten des Raums. */
  z.strictObject({ type: z.literal("walkTo"), point }),
  /**
   * Überspringt den laufenden Sprechtext (FA-E-18) oder spult eine Zwischensequenz vor (FA-E-20). Sonst passiert nichts.
   * Mit `line: true` endet auch in einer Zwischensequenz nur der laufende Sprechtext.
   */
  z.strictObject({ type: z.literal("skip"), line: z.literal(true).optional() }),
  /** Verb auf ein Interaktionsziel anwenden: hinlaufen, dann die Effekte des Verbs (FA-E-06). */
  z.strictObject({ type: z.literal("interact"), target: z.string().min(1), verb: z.enum(VERBS) }),
  /** Wählt eine angebotene Option des offenen Dialogs (FA-E-19). */
  z.strictObject({ type: z.literal("choose"), option: z.string().min(1) }),
  /** Ausgang benutzen: hinlaufen zum `walkTo`-Punkt des Ausgang-Hotspots, dann Raumwechsel (FA-E-16). */
  z.strictObject({ type: z.literal("exit"), target: z.string().min(1) }),
  /** Inventar-Gegenstand auf ein Interaktionsziel anwenden, bei Figuren geben: hinlaufen, dann Effekte (FA-E-14). */
  z.strictObject({ type: z.literal("useItem"), item: z.string().min(1), target: z.string().min(1) }),
  /** Zwei verschiedene Inventar-Gegenstände kombinieren, ohne Anlaufweg (FA-E-15). */
  z.strictObject({ type: z.literal("combine"), a: z.string().min(1), b: z.string().min(1) })
    .refine((c) => c.a !== c.b, "combine braucht zwei verschiedene Gegenstände"),
  /** Inventar-Gegenstand ansehen: Die Spielfigur sagt dessen Beschreibung (FA-E-14, Inventar-Menü). */
  z.strictObject({ type: z.literal("inspect"), item: z.string().min(1) }),
  /** Alchemiegegenstand aus einem freigeschalteten Rezept herstellen, ohne Anlaufweg (FA-G-01). */
  z.strictObject({ type: z.literal("craft"), recipe: z.string().min(1) }),
  /** Buch aus dem Inventar aufschlagen (`book` in item.json, FA-E-78). */
  z.strictObject({ type: z.literal("read"), item: z.string().min(1) }),
  /** Im offenen Buch eine Seite weiter oder zurück (FA-E-78). Am Anfang und am Ende passiert nichts. */
  z.strictObject({ type: z.literal("turnPage"), by: z.union([z.literal(1), z.literal(-1)]) }),
  /** Schließt das offene Buch (FA-E-78). */
  z.strictObject({ type: z.literal("closeBook") }),
  /** Am offenen Brett ein Stück auf einen Platz legen, `null`: daneben (FA-E-68). */
  z.strictObject({ type: z.literal("place"), piece: z.string().min(1), place: z.string().min(1).nullable() }),
  /** Am offenen Brett ein Stück um einen Schritt drehen (FA-E-62). */
  z.strictObject({ type: z.literal("turnPiece"), piece: z.string().min(1), by: z.union([z.literal(1), z.literal(-1)]) }),
  /** Wertet das offene Brett (FA-E-68). Solange noch etwas fehlt, `board.incomplete`. */
  z.strictObject({ type: z.literal("confirmBoard") }),
  /** Legt das offene Brett weg, alles bleibt liegen (FA-E-68). */
  z.strictObject({ type: z.literal("closeBoard") }),
  /** Im offenen Zeitspiel ein Schlag (FA-E-63). */
  z.strictObject({ type: z.literal("hit"), after }),
  /** Im offenen Zeitspiel ein Ruf (FA-E-64). */
  z.strictObject({ type: z.literal("call"), call: z.string().min(1), after }),
  /** Beim Brauen die Flamme auf eine Stufe ab 0 stellen (FA-E-66). */
  z.strictObject({ type: z.literal("flame"), to: z.number().int().min(0) }),
  /** Beim Brauen eine Zutat hineingeben. Der Kern verbraucht sie nicht (FA-E-66). */
  z.strictObject({ type: z.literal("drop"), item: z.string().min(1) }),
  /** Vom Kessel zurücktreten: schließt das Spiel ungelöst, geschaffte Runden und Fehler bleiben (FA-E-66). */
  z.strictObject({ type: z.literal("leaveTiming") }),
  /** Ohne Zeitdruck weiter: schließt Takt und Rufen und erzählt sie als Gespräch, beim Brauen bleibt der Kessel offen (FA-E-85). */
  z.strictObject({ type: z.literal("calmTiming") }),
  /** Im offenen Zeitspiel nach einer Unterbrechung neu einsteigen, Fehler bleiben (FA-E-63, FA-E-64). */
  z.strictObject({ type: z.literal("recueTiming") }),
  /** Spielstand in den Speicherplatz schreiben, nur im Ruhezustand, sonst `save.busy` (FA-E-21). */
  z.strictObject({ type: z.literal("save") }),
  /** Spielstand aus dem Speicherplatz laden, nur im Ruhezustand, sonst `load.busy` (NF-V-03). */
  z.strictObject({ type: z.literal("load") }),
]);

export type Command = z.infer<typeof command>;
export type CommandResult = { ok: true } | { ok: false; error: RuntimeError };
export type CommandContext = {
  content: ContentIndex;
  state: GameState;
  effects: Pick<EffectRunner, "skip">;
  /** Ein Effekt wartet oder Effekte stehen an (`runtime.busy`, FA-E-17). */
  busy: boolean;
  /** Hinlaufen, dann handeln (FA-E-06). */
  approach: Approach;
  runEffects(effects: readonly Effect[]): void;
  /** Die Spielfigur bleibt stehen (`interact` aus der Ferne, FA-E-89). */
  halt(): void;
  /** Speicherplatz für `save` (FA-E-21) und `load` (NF-V-03) */
  saveStore: SaveStore;
  /** Für `load`: meldet die übernommenen Wechsel (NF-V-03), für `craft`: `crafted` (FA-G-01) */
  events: EventBus<EngineEvents>;
};

/**
 * Befehlstypen, die der Kern auch annimmt, während ein Skript läuft: `skip` (FA-E-18), `choose` (FA-E-19), `turnPage` und
 * `closeBook` (FA-E-78), dazu die Befehle am Brett (FA-E-68) und im Zeitspiel (FA-E-63, FA-E-64, FA-E-66). `confirmBoard` prüft selbst, ob dort noch etwas läuft.
 * Alle anderen lehnt `runCommand` dann mit `command.busy` ab. Diese Befehle steuern das Skript und lassen eine
 * vorgemerkte Aktion (Anlaufweg) stehen.
 */
export const ALLOWED_WHILE_BUSY: readonly string[] = ["skip", "choose", "turnPage", "closeBook", "place", "turnPiece", "confirmBoard", "closeBoard", "hit", "call", "flame", "drop", "leaveTiming", "calmTiming", "recueTiming"];

/**
 * Befehlstypen, die den Ruhezustand selbst prüfen und mit eigenem Code ablehnen: `save` (`save.busy`, FA-E-21) und
 * `load` (`load.busy`, NF-V-03).
 * `runCommand` lehnt sie nie mit `command.busy` ab und verwirft für sie keine vorgemerkte Aktion.
 */
export const CHECK_REST_THEMSELVES: readonly string[] = ["save", "load"];

/** Befehlstypen, die nur im Ruhezustand laufen, aber die Spielfigur nicht betreffen: Weg und vorgemerkte Aktion bleiben. */
export const KEEPS_APPROACH: readonly string[] = ["craft"];

type Handler<C extends Command> = (ctx: CommandContext, cmd: C) => CommandResult;
type Handlers = { [K in Command["type"]]: Handler<Extract<Command, { type: K }>> };

const fail = (code: string, message: string): CommandResult => ({ ok: false, error: { code, message } });

const HANDLERS: Handlers = {
  walkTo: ({ content, state }, cmd) => {
    const room = content.rooms.get(state.room);
    if (!room) return fail("state.ref-missing", `Raum „${state.room}“ gibt es nicht`);
    return planWalk(room.def.walkable, state.player, cmd.point);
  },
  skip: ({ effects }, cmd) => {
    effects.skip(cmd.line);
    return { ok: true };
  },
  interact,
  choose: chooseOption,
  exit, // FA-E-16, effects/room/exit.ts
  useItem: applyItem,
  combine,
  inspect,
  craft, // FA-G-01, interaction/items/craft.ts
  read: readItem, // FA-E-78, books/book.ts
  turnPage,
  closeBook,
  place: placePiece, // FA-E-68, board/commands.ts
  turnPiece,
  confirmBoard,
  closeBoard,
  hit: hitTiming, // FA-E-63, timing/commands.ts
  call: callTiming, // FA-E-64
  flame: flameTiming, // FA-E-66
  drop: dropTiming,
  leaveTiming,
  calmTiming, // FA-E-85
  recueTiming,
  save, // FA-E-21, save/commands.ts
  load, // NF-V-03, save/commands.ts
};

/**
 * Prüft und führt einen Befehl aus. Unbekannte oder ungültige Befehle ändern nichts und liefern `command.invalid`.
 * Läuft ein Skript, liefern alle Befehle außer `ALLOWED_WHILE_BUSY` und `CHECK_REST_THEMSELVES` `command.busy`. Jeder
 * andere angenommene Befehl außer `KEEPS_APPROACH` verwirft eine vorgemerkte Aktion (Anlaufweg, FA-E-06), auch wenn er
 * danach scheitert.
 */
export function runCommand(ctx: CommandContext, input: unknown): CommandResult {
  const parsed = command.safeParse(input);
  if (!parsed.success) return fail("command.invalid", `Befehl ungültig: ${parsed.error.issues.map((i) => i.message).join("; ")}`);
  const cmd = parsed.data;
  if (CHECK_REST_THEMSELVES.includes(cmd.type)) return (HANDLERS[cmd.type] as Handler<Command>)(ctx, cmd);
  const scriptControl = ALLOWED_WHILE_BUSY.includes(cmd.type);
  if (ctx.busy && !scriptControl) return fail("command.busy", `Befehl „${cmd.type}“ abgelehnt: Ein Skript läuft`);
  if (!scriptControl && !KEEPS_APPROACH.includes(cmd.type)) ctx.approach.cancel();
  return (HANDLERS[cmd.type] as Handler<Command>)(ctx, cmd);
}
