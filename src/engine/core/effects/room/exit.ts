// Befehl `exit(target)` (FA-E-16, Engine-Konzept: Befehle und Eingabe „Linksklick auf Ausgang-Hotspot“): Die Spielfigur
// läuft zum `walkTo`-Punkt des Ausgangs, dreht sich und wechselt dann über den Effekt-Läufer den Raum (`changeRoom`).
// Ist die Bedingung `exit.if` nicht erfüllt, laufen stattdessen die Effekte aus `exit.else` (Asset-Vertrag: Raum).
import type { Effect, Hotspot } from "../../schema/index.ts";
import type { InteractContext, InteractResult } from "../../interaction/interact.ts";
import { findTarget } from "../../interaction/targets.ts";

const fail = (code: string, message: string): InteractResult => ({ ok: false, error: { code, message } });

/**
 * Effekte bei Ankunft am Ausgang. Die Bedingung prüft der Effekt-Läufer per `if` erst, wenn sie an der Reihe ist, also
 * mit dem Zustand bei Ankunft, nicht beim Klick.
 */
export function exitEffects(exit: NonNullable<Hotspot["exit"]>): Effect[] {
  const change: Effect = { type: "changeRoom", room: exit.room, spawn: exit.spawn };
  return exit.if === undefined ? [change] : [{ type: "if", cond: exit.if, then: [change], else: exit.else ?? [] }];
}

/**
 * Prüft das Ziel, lässt die Spielfigur hinlaufen und merkt den Raumwechsel vor. Unbekanntes oder unsichtbares Ziel:
 * `command.target-unknown`. Ziel ohne `exit`: `command.exit-missing`. In beiden Fällen bleibt der Zustand.
 */
export function exit(ctx: InteractContext, cmd: { target: string }): InteractResult {
  const target = findTarget(ctx.content, ctx.state, cmd.target);
  if (!target) return fail("command.target-unknown", `Interaktionsziel „${cmd.target}“ gibt es in „${ctx.state.room}“ nicht oder es ist nicht sichtbar`);
  const door = target.kind === "hotspot" ? ctx.content.rooms.get(ctx.state.room)?.def.hotspots?.[target.id]?.exit : undefined;
  if (!door) return fail("command.exit-missing", `„${target.name}“ ist kein Ausgang`);
  const { x, y } = target.walkTo;
  return ctx.approach.start({ to: [x, y], facing: target.facing }, () => ctx.runEffects(exitEffects(door)));
}
