// Spielstand laden (NF-V-03, Asset-Vertrag: Zustand). Erst prüfen, dann übernehmen: Ein abgelehnter Spielstand ändert
// nichts. Übernommen werden Raum, Spielfigur, Flags und Inventar (in der gespeicherten Reihenfolge). Den Gleichstand der
// Waagen rechnet der Kern dabei neu (FA-E-67). Flüchtiges endet wie beim Raumwechsel: kein Weg, niemand spricht,
// Nebenfiguren an ihrer Platzierung (über `roomEntered`). `onEnter` läuft nicht, sonst wiche der Zustand vom gespeicherten ab. Die Inhaltsprüfung steht in checkState.ts (auch für `save`).
import type { ContentIndex } from "../content/load.ts";
import type { EngineEvents, EventBus, RuntimeError } from "../runtime/events.ts";
import type { GameState } from "../runtime/state.ts";
import { savedState, type SavedState } from "../schema/state.ts";
import { reweighed } from "../state/scales.ts";

export type Parsed = { ok: true; value: SavedState } | { ok: false; error: RuntimeError };

const error = (code: string, message: string): RuntimeError => ({ code, message });

/** JSON-Text eines Spielstands lesen und mit dem Schema prüfen: `state.json-invalid` oder `state.schema`. */
export function parseSavedState(text: string): Parsed {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch (e) {
    return { ok: false, error: error("state.json-invalid", `Spielstand ist kein gültiges JSON: ${e instanceof Error ? e.message : String(e)}`) };
  }
  const result = savedState.safeParse(data);
  if (result.success) return { ok: true, value: result.data };
  const issues = result.error.issues.map((i) => `${i.path.length ? i.path.join(".") : "(Spielstand)"}: ${i.message}`);
  return { ok: false, error: error("state.schema", `Spielstand verletzt das Schema: ${issues.join("; ")}`) };
}

export type ApplyContext = { content: Pick<ContentIndex, "scales">; state: GameState; events: EventBus<EngineEvents> };

type World = { flags: ReadonlySet<string>; inventory: ReadonlyMap<string, number> };

/**
 * Übernimmt einen geprüften Spielstand. Meldet `flagChanged` je gewechseltem Flag, `inventoryChanged` je Gegenstand,
 * dessen Anzahl oder Platz sich ändert, und zuletzt `roomEntered`. Wie beim Raumwechsel (`changeRoom`) kein
 * `partVisibilityChanged`: Die Darstellung baut bei `roomEntered` den Raum nach dem Zustand neu auf, auch im selben Raum.
 */
export function applySavedState({ content, state, events }: ApplyContext, s: SavedState): void {
  state.clocks.clear(); // vor den Ereignissen: Der Rest kommt jetzt aus den gespeicherten Zehnteln (FA-E-65)
  const before: World = { flags: new Set(state.flags), inventory: new Map(state.inventory) };
  state.room = s.room;
  Object.assign(state.player, { x: s.player.x, y: s.player.y, facing: s.player.facing, path: [] });
  state.speaking.clear();
  state.flags.clear();
  for (const f of reweighed(content.scales, s.flags)) state.flags.add(f);
  state.inventory.clear();
  for (const { item, count } of s.inventory) state.inventory.set(item, count);

  emitFlagChanges(events, before.flags, state.flags);
  emitInventoryChanges(events, before.inventory, state.inventory);
  events.emit("roomEntered", { room: s.room });
}

function emitFlagChanges(events: EventBus<EngineEvents>, before: ReadonlySet<string>, after: ReadonlySet<string>) {
  for (const flag of new Set([...before, ...after]))
    if (before.has(flag) !== after.has(flag)) events.emit("flagChanged", { flag, on: after.has(flag) });
}

/** Auch ein Platzwechsel zählt: Die Inventar-Anzeige liest die Reihenfolge nur bei `inventoryChanged` neu. */
function emitInventoryChanges(events: EventBus<EngineEvents>, before: ReadonlyMap<string, number>, after: ReadonlyMap<string, number>) {
  const oldOrder = [...before.keys()];
  const newOrder = [...after.keys()];
  for (const item of new Set([...oldOrder, ...newOrder])) {
    const count = after.get(item) ?? 0;
    if (count !== (before.get(item) ?? 0) || oldOrder.indexOf(item) !== newOrder.indexOf(item)) events.emit("inventoryChanged", { item, count });
  }
}
