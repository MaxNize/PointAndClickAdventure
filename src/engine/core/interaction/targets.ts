// Interaktionsziele im aktuellen Raum (FA-E-05, FA-E-06, Engine-Konzept: Eingabe, Asset-Vertrag: Raum und Aktionen).
// Ziel-IDs: Hotspots mit ihrem Schlüssel `hotspot-<name>`, platzierte Figuren mit der Figur-ID, platzierte Gegenstände
// mit der Gegenstands-ID. So stehen sie auch im Lösungsweg (`"target": "hotspot-kiste"`). Gesucht wird in dieser
// Reihenfolge: Hotspot, Figur, Gegenstand.
import type { ContentIndex } from "../content/load.ts";
import type { Effect, Facing, Position, Room } from "../schema/index.ts";
import { placementOf } from "../scene/placement.ts";
import { isVisible, type WorldState } from "../state/conditions.ts";
import { isPlacedItemShown } from "../state/placedItems.ts";
import { displayName } from "./displayName.ts";

/** Verben aus dem Asset-Vertrag (Aktionen), in der Reihenfolge des Kontextmenüs. */
export const VERBS = ["look", "take", "use", "open", "talk"] as const;
export type Verb = (typeof VERBS)[number];
export type VerbEffects = { look: readonly Effect[] } & Partial<Record<Verb, readonly Effect[]>>;

export type InteractionTarget = {
  id: string;
  kind: "hotspot" | "character" | "item";
  /** Anzeigename: Hotspot `name`, Figur `displayName` (FA-E-48), Gegenstand `name` aus item.json */
  name: string;
  /** Hier steht die Spielfigur bei jeder Aktion, außer bei `looksFromAfar`. */
  walkTo: Position;
  /** Blickrichtung der Spielfigur bei der Aktion, nur Hotspots */
  facing?: Facing;
  /** „Ansehen“ ohne Hinlaufen (FA-E-89) */
  lookFromAfar?: boolean | undefined;
  /** Effekte je Verb. `look` gibt es immer, Vorgaben für fehlende Einträge sind eingesetzt. */
  verbs: VerbEffects;
  /** Hotspot mit `exit`: Linksklick heißt Raumwechsel (FA-E-16). */
  exit: boolean;
  /** Einsatzorte (FA-E-14): `useItem` am Hotspot, `give` an der Figur, je Gegenstands-ID eine Effektliste */
  itemEffects?: Readonly<Record<string, readonly Effect[]>> | undefined;
};

/** Geht diese Handlung von dort, wo die Spielfigur steht? Nur „Ansehen“, und nur mit `lookFromAfar` (FA-E-89). */
export const looksFromAfar = (target: InteractionTarget, verb: Verb): boolean => verb === "look" && target.lookFromAfar === true;

/** Zustand, den die Suche braucht: aktueller Raum, Flags und Inventar. `GameState` erfüllt ihn. */
export type TargetState = WorldState & { room: string };

type Lookup = { content: ContentIndex; room: Room; state: TargetState; id: string };

/**
 * „Ansehen“ ohne eigenen Eintrag: `description` aus item.json (Asset-Vertrag: Gegenstand). Fehlt item.json (meldet der
 * Validator als `content.ref-missing`), der Standardtext `defaults.look` aus game.json.
 */
function defaultLook(content: ContentIndex, item: string): Effect[] {
  const text = content.items.get(item)?.def.description ?? content.game?.defaults.look;
  return text === undefined ? [] : [{ type: "say", text }];
}

function hotspotTarget({ room, state, id }: Lookup): InteractionTarget | undefined {
  const h = room.hotspots?.[id];
  if (!h || !isVisible(h.visibleIf, state)) return undefined;
  return { id, kind: "hotspot", name: h.name, walkTo: h.walkTo, facing: h.facing, lookFromAfar: h.lookFromAfar, verbs: h.verbs, exit: h.exit !== undefined, itemEffects: h.useItem };
}

function characterTarget({ content, room, state, id }: Lookup): InteractionTarget | undefined {
  const p = placementOf(room, id, state);
  if (!p) return undefined;
  return { id, kind: "character", name: displayName(content, id, state), walkTo: p.walkTo, lookFromAfar: p.lookFromAfar, verbs: p.verbs, exit: false, itemEffects: p.give };
}

/** Ohne eigene `verbs` gilt: Ansehen sagt `description`, Nehmen führt `pickUp` aus (Asset-Vertrag: Raum). */
function itemTarget({ content, room, state, id }: Lookup): InteractionTarget | undefined {
  const p = room.items?.find((i) => i.item === id);
  if (!p || !isPlacedItemShown(room.id, p, state)) return undefined;
  const own: Partial<VerbEffects> = p.verbs ?? { take: [{ type: "pickUp", item: id }] };
  const name = content.items.get(id)?.def.name ?? id;
  return { id, kind: "item", name, walkTo: p.walkTo, lookFromAfar: p.lookFromAfar, verbs: { ...own, look: own.look ?? defaultLook(content, id) }, exit: false };
}

/**
 * Sichtbares Interaktionsziel `id` im aktuellen Raum oder `undefined`: unbekannt, `visibleIf` nicht erfüllt oder
 * Gegenstand schon aufgenommen. Die Spielfigur ist kein Interaktionsziel.
 */
export function findTarget(content: ContentIndex, state: TargetState, id: string): InteractionTarget | undefined {
  const room = content.rooms.get(state.room)?.def;
  if (!room) return undefined;
  const lookup = { content, room, state, id };
  return hotspotTarget(lookup) ?? characterTarget(lookup) ?? itemTarget(lookup);
}
