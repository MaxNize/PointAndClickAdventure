// Befehle `combine(a, b)` (FA-E-15) und `inspect(item)` für Inventar-Gegenstände (Engine-Konzept: Befehle und Eingabe,
// Asset-Vertrag: Gegenstand). Beide brauchen keinen Anlaufweg, die Effekte starten sofort über den Effekt-Läufer.
// Eine Kombination steht nur bei einem der beiden Gegenstände (`combine` in item.json), die Engine findet sie in
// beiden Reihenfolgen. Ohne Eintrag kommt `defaults.combine`, alle Gegenstände bleiben unverändert (FA-G-04).
import type { ContentIndex } from "../../content/load.ts";
import type { GameState } from "../../runtime/state.ts";
import type { Effect } from "../../schema/index.ts";
import { defaultSay, heldError, type ItemCommandResult } from "./held.ts";

export type ItemCommandContext = {
  content: ContentIndex;
  state: GameState;
  /** Startet eine Effektliste wie `runtime.runEffects` */
  runEffects(effects: readonly Effect[]): void;
};

/** Effektliste der Kombination von `a` und `b`, gleich in beiden Reihenfolgen, oder `undefined` ohne Eintrag. */
export function combination(content: ContentIndex, a: string, b: string): readonly Effect[] | undefined {
  return content.items.get(a)?.def.combine?.[b] ?? content.items.get(b)?.def.combine?.[a];
}

/**
 * Kombiniert zwei verschiedene Gegenstände im Inventar. Fehlt einer: `item.not-in-inventory` bzw. `item.unknown`, der
 * Zustand bleibt. Ohne Eintrag sagt die Spielfigur `defaults.combine`. `a` gleich `b` lehnt schon das Befehlsschema ab.
 */
export function combine(ctx: ItemCommandContext, cmd: { a: string; b: string }): ItemCommandResult {
  const notHeld = heldError(ctx.content, ctx.state, cmd.a) ?? heldError(ctx.content, ctx.state, cmd.b);
  if (notHeld) return notHeld;
  ctx.runEffects(combination(ctx.content, cmd.a, cmd.b) ?? defaultSay(ctx.content.game?.defaults.combine));
  return { ok: true };
}

/**
 * „Ansehen“ im Inventar: Die Spielfigur sagt `description` aus item.json, ohne item.json `defaults.look`, wie
 * „Ansehen“ an einem platzierten Gegenstand (FA-E-06). Fehlt der Gegenstand im Inventar, ändert sich nichts.
 */
export function inspect(ctx: ItemCommandContext, cmd: { item: string }): ItemCommandResult {
  const notHeld = heldError(ctx.content, ctx.state, cmd.item);
  if (notHeld) return notHeld;
  ctx.runEffects(defaultSay(ctx.content.items.get(cmd.item)?.def.description ?? ctx.content.game?.defaults.look));
  return { ok: true };
}
