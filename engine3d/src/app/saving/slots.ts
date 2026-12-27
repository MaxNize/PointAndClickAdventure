// Plätze für Spielstände im Speicher des Browsers (docs/vertrag/spielstand.md, FA-E-56). Alle Spiele laufen auf derselben Adresse,
// darum hat jedes seine eigenen Schlüssel. Nichts hier wirft, und was ein Schreiben verdrängt, ist vorher an seinem neuen Platz.
import type { RuntimeError } from "@engine/core/runtime/events.ts";
import { readRecord, type RecordResult, type SaveRecord } from "./record.ts";

/** `auto`: der laufende Stand. `vorher`: das Spiel davor. `raum`: der letzte Stand vor dem Raumwechsel. `1` bis `3`: Plätze des Spielers */
export const SLOTS = ["auto", "vorher", "raum", "1", "2", "3"] as const;
export type Slot = (typeof SLOTS)[number];
export type SlotStorage = { getItem(key: string): string | null; setItem(key: string, value: string): void };
/** Wohin der bisherige automatische Stand geht, bevor ihn ein neuer ersetzt */
export type KeepAs = "vorher" | "raum";

export type Slots = {
  /** `undefined`: leer oder nicht lesbar */
  read(slot: Slot): RecordResult | undefined;
  /** Ersetzt den automatischen Stand. Geht der bisherige nicht nach `vorher`, wird auch nicht geschrieben: Er wäre sonst verloren. */
  save(record: SaveRecord, keep?: KeepAs): RuntimeError | undefined;
};

export const slotKey = (game: string, slot: Slot) => `kabinett3d.stand.${game}.${slot}`;
const FULL = "Der Speicher ist voll, das Spiel sichert gerade nicht.", LOCKED = "Dieser Browser lässt kein Speichern zu.";
const storageError = (e: unknown): RuntimeError => ({ code: "stand.storage", message: (e as Error | undefined)?.name === "QuotaExceededError" ? FULL : LOCKED });

export function createSlots({ storage, game }: { storage: SlotStorage | undefined; game: string }): Slots {
  const get = (slot: Slot) => storage?.getItem(slotKey(game, slot)) ?? undefined;
  const set = (slot: Slot, text: string) => { if (!storage) throw new Error(LOCKED); storage.setItem(slotKey(game, slot), text); };
  const broken = (text: string) => { const read = readRecord(text, game); return !read.ok && read.error.code === "stand.unreadable"; };

  /** Legt den bisherigen Stand beiseite und gibt zurück, wie es wieder wie vorher wird. Ein beschädigter verdrängt keinen brauchbaren. */
  function keepOld(old: string | undefined, keep: KeepAs): () => void {
    const there = get(keep);
    if (old === undefined || (broken(old) && there !== undefined && !broken(there))) return () => {};
    set(keep, old);
    return () => { if (there !== undefined) set(keep, there); };
  }
  function replace(record: SaveRecord, keep: KeepAs | undefined) {
    let undo = () => {};
    // `raum` ist eine Zugabe. Fehlt dafür der Platz, zählt der laufende Stand mehr.
    if (keep) try { undo = keepOld(get("auto"), keep); } catch (e) { if (keep === "vorher") throw e; }
    try { set("auto", JSON.stringify(record)); } catch (e) { undo(); throw e; }
  }
  return {
    read(slot) {
      try { const text = get(slot); return text === undefined ? undefined : readRecord(text, game); } catch { return undefined; }
    },
    save(record, keep) {
      try { replace(record, keep); return undefined; } catch (e) { return storageError(e); }
    },
  };
}
