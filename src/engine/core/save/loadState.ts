// Spielstand laden (NF-V-03, Asset-Vertrag: Zustand). Erst prüfen, dann übernehmen: Ein abgelehnter Spielstand ändert
// nichts. Übernommen werden Raum, Spielfigur, Flags und Inventar (in der gespeicherten Reihenfolge). Flüchtiges endet
// wie beim Raumwechsel: kein Weg, niemand spricht, Nebenfiguren an ihrer Platzierung (über `roomEntered`). `onEnter`
// läuft nicht, sonst wiche der Zustand vom gespeicherten ab.
import type { ContentIndex } from "../content/load.ts";
import { isInWalkable } from "../geometry/polygon.ts";
import type { EngineEvents, EventBus, RuntimeError } from "../runtime/events.ts";
import type { GameState } from "../runtime/state.ts";
import { partChanges, partVisibility } from "../scene/parts.ts";
import { savedState, type SavedState } from "../schema/state.ts";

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

/** Prüft den Spielstand gegen den Inhalt. Der erste Verstoß kommt zurück, ohne Verstoß `undefined`. */
export function checkSavedState(content: ContentIndex, s: SavedState): RuntimeError | undefined {
  const room = content.rooms.get(s.room);
  if (!room) return error("state.ref-missing", `Raum „${s.room}“ gibt es nicht`);
  for (const { item, count } of s.inventory) {
    const def = content.items.get(item)?.def;
    if (!def) return error("state.ref-missing", `Gegenstand „${item}“ gibt es nicht`);
    if (def.maxCount !== undefined && count > def.maxCount)
      return error("state.quest-limit", `Gegenstand „${item}“: ${count} Exemplare, Höchstmenge ${def.maxCount}`);
  }
  if (!isInWalkable(room.def.walkable, [s.player.x, s.player.y]))
    return error("state.player-outside-walkable", `Spielfigur bei (${s.player.x}, ${s.player.y}) liegt außerhalb der begehbaren Fläche von „${s.room}“`);
  return undefined;
}

export type ApplyContext = { content: ContentIndex; state: GameState; events: EventBus<EngineEvents> };

type World = { flags: ReadonlySet<string>; inventory: ReadonlyMap<string, number> };

/**
 * Übernimmt einen geprüften Spielstand. Meldet `flagChanged` je gewechseltem Flag, `inventoryChanged` je Gegenstand,
 * dessen Anzahl oder Platz sich ändert, `partVisibilityChanged` je Raumteil des neuen Raums und zuletzt `roomEntered`:
 * Die Darstellung baut den Raum daraus neu auf, auch im selben Raum.
 */
export function applySavedState({ content, state, events }: ApplyContext, s: SavedState): void {
  const before: World = { flags: new Set(state.flags), inventory: new Map(state.inventory) };
  state.room = s.room;
  Object.assign(state.player, { x: s.player.x, y: s.player.y, facing: s.player.facing, path: [] });
  state.speaking.clear();
  state.flags.clear();
  for (const f of s.flags) state.flags.add(f);
  state.inventory.clear();
  for (const { item, count } of s.inventory) state.inventory.set(item, count);

  emitFlagChanges(events, before.flags, state.flags);
  emitInventoryChanges(events, before.inventory, state.inventory);
  const room = content.rooms.get(s.room)?.def ?? {};
  for (const e of partChanges(partVisibility(room, before), partVisibility(room, state))) events.emit("partVisibilityChanged", e);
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
