// content/items/<gegenstand-id>/item.json (Asset-Vertrag: Gegenstand, FA-G-11). Rezepte haben ihr
// eigenes Schema (recipe.ts). Typ und Höchstmenge zusammen sowie doppelte Kombinationen prüft der Validator, nicht dieses
// Schema, damit die Fehler ihren eigenen Code tragen (item.quest-max-missing, item.alchemie-max-forbidden).
import { z } from "zod";
import { id, schemaVersion, text } from "./common.ts";
import { effectList } from "./effect.ts";

export const ITEM_TYPES = ["alchemie", "quest", "splitter"] as const;

export const item = z.strictObject({
  schemaVersion,
  id,
  name: text,
  /** Text bei „Ansehen“ */
  description: text,
  /**
   * `alchemie`: herstellbar, unbegrenzt. `quest`: nicht herstellbar, begrenzt durch `maxCount`. `splitter`: wie `quest`,
   * höchstens einer je Spiel, mit eigener Anzeige statt im Inventar und nicht kombinierbar (FA-G-16).
   */
  type: z.enum(ITEM_TYPES),
  /** Höchstmenge im Inventar (FA-G-07). Pflicht bei `quest` und `splitter`, verboten bei `alchemie`. */
  maxCount: z.number().int().min(1).optional(),
  /** Erlaubte Kombinationen: Gegenstands-ID → Effektliste. Steht nur bei einem der beiden Gegenstände. */
  combine: z.record(id, effectList).optional(),
  /** Lesbares Buch (FA-E-78): Das Inventar-Menü zeigt „Lesen“ */
  book: id.optional(),
});

export type Item = z.infer<typeof item>;
export type ItemType = Item["type"];
