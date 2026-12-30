// Plätze für Spielstände im Speicher des Browsers (docs/vertrag/spielstand.md, FA-E-56). Alle Spiele laufen auf derselben Adresse,
// darum hat jedes seine eigenen Schlüssel. Nichts hier wirft, und was ein Schreiben verdrängt, ist vorher an seinem neuen Platz.
import type { RuntimeError } from "@engine/core/runtime/events.ts";
import { readRecord, type RecordResult, type SaveRecord } from "./record.ts";

/** `auto`: der laufende Stand. `vorher`: das Spiel davor. `raum`: der letzte Stand vor dem Raumwechsel. `anfang`: der Anfang des Kapitels. `1` bis `3`: Plätze des Spielers */
export const SLOTS = ["auto", "vorher", "raum", "anfang", "1", "2", "3"] as const;
export type Slot = (typeof SLOTS)[number];
/** Plätze, die nur der Spieler belegt. Von selbst schreibt dorthin niemand. */
export const OWN = ["1", "2", "3"] as const satisfies readonly Slot[];
export type OwnSlot = (typeof OWN)[number];
export type SlotStorage = { getItem(key: string): string | null; setItem(key: string, value: string): void; removeItem(key: string): void };
/**
 * Unter dieser Spielzeit (ms) seit dem Laden verdrängt ein Spiel in `vorher` kein längeres: Zweimal „Neues Spiel“ oder ein Blick in zwei
 * Plätze kostet sonst das lange davor. So viel muss auch ein anderer Tab im selben Spiel weiter sein als der Stand in `vorher`, damit er ihn
 * dort ersetzt.
 */
export const SHORT_GAME_MS = 5 * 60_000;
/** So beginnt die Nummer (`run`) jedes Durchgangs, den ein Tester mit einer Szene oder Datei begonnen hat (src/dev). */
export const TEST_RUN = "test-";
/** Wohin der bisherige automatische Stand geht, bevor ihn ein neuer ersetzt */
export type KeepAs = "vorher" | "raum";

export type Slots = {
  /** `undefined`: leer oder nicht lesbar */
  read(slot: Slot): RecordResult | undefined;
  /**
   * Ersetzt den automatischen Stand. Hat ihn inzwischen ein anderer Tab geschrieben, geht dessen Stand nach `vorher`, auch ohne `keep`.
   * Lässt sich der bisherige nicht dorthin schreiben, bleibt alles, wie es ist: Er wäre sonst verloren.
   */
  save(record: SaveRecord, keep?: KeepAs): RuntimeError | undefined;
  /** Belegt einen Platz des Spielers oder den für den Kapitelanfang. Was dort lag, ist danach weg. Geht es nicht, bleibt es liegen. */
  put(slot: OwnSlot | "anfang", record: SaveRecord): RuntimeError | undefined;
  /** Geht der Stand aus `auto` nach `vorher`, wenn ein anderes Spiel ihn ersetzt? */
  keeps(): boolean;
  /** Verdrängt er dabei einen anderen, der noch zu brauchen ist? */
  replaces(): boolean;
  /** Liegt in `auto` etwas anderes, als diese Seite beim Öffnen fand oder zuletzt schrieb? */
  overtaken(): boolean;
};

export const slotKey = (game: string, slot: Slot) => `kabinett3d.stand.${game}.${slot}`;
const FULL = "Der Speicher ist voll, das Spiel sichert gerade nicht.", LOCKED = "Dieser Browser lässt kein Speichern zu.";
const storageError = (e: unknown): RuntimeError => ({ code: "stand.storage", message: (e as Error | undefined)?.name === "QuotaExceededError" ? FULL : LOCKED });

/** Nimmt der Browser überhaupt etwas an? Manche geben den Speicher heraus und lehnen dann jedes Schreiben ab. */
export function canStore(storage: SlotStorage | undefined): boolean {
  const probe = "kabinett3d.probe";
  try { storage?.setItem(probe, "1"); storage?.removeItem(probe); return storage !== undefined; } catch (e) { return (e as Error | undefined)?.name === "QuotaExceededError"; }
}

export function createSlots({ storage, game }: { storage: SlotStorage | undefined; game: string }): Slots {
  const get = (slot: Slot) => storage?.getItem(slotKey(game, slot)) ?? undefined;
  const set = (slot: Slot, text: string) => { if (!storage) throw new Error(LOCKED); storage.setItem(slotKey(game, slot), text); };
  const peek = (slot: Slot) => { try { return get(slot); } catch { return undefined; } };
  /** Was diese Seite in `auto` kennt: beim Öffnen gefunden oder zuletzt geschrieben */
  let mine = peek("auto");
  const overtaken = () => { const there = peek("auto"); return there !== undefined && there !== mine; };
  /**
   * Zeit (ms), die nur in diesem Stand steckt: gespielt seit dem Laden, denn was davor war, liegt noch auf dem Platz. Ohne die Angabe zählt
   * alles. Beschädigt zählt nichts. Was nur dieses Spiel nicht lesen kann, etwa eine neuere Fassung, gilt als lang.
   */
  function playedIn(text: string): number {
    const read = readRecord(text, game);
    if (read.ok) return read.record.sinceLoadMs ?? read.record.playedMs;
    return read.error.code === "stand.unreadable" ? -1 : Infinity;
  }
  function isTest(text: string): boolean {
    const read = readRecord(text, game);
    return read.ok && read.record.run.startsWith(TEST_RUN);
  }
  /**
   * Bleibt am Platz liegen, was dort steht? Ein beschädigter Stand verdrängt keinen brauchbaren, in `vorher` ein kurzes Spiel kein längeres
   * und der Versuch eines Testers gar keinen: Mit `?szene=` beginnt jedes Neuladen einen weiteren.
   */
  function stays(there: string, old: string, keep: KeepAs): boolean {
    if (keep === "vorher" && isTest(old)) return true;
    const played = playedIn(old);
    return played < (keep === "vorher" ? SHORT_GAME_MS : 0) && playedIn(there) > played;
  }
  /** Hält `there` denselben Durchgang schon fast so weit fest wie `old`? Sonst schrieben zwei spielende Tabs `vorher` bei jedem Sichern neu. */
  function covers(there: string, old: string): boolean {
    const [a, b] = [readRecord(there, game), readRecord(old, game)];
    return a.ok && b.ok && b.record.run !== "" && a.record.run === b.record.run && b.record.playedMs - a.record.playedMs < SHORT_GAME_MS;
  }
  /** Legt einen Stand beiseite, außer `spare` nennt den dortigen wichtiger. Gibt zurück, wie es wieder wie vorher wird. */
  function keepOld(old: string | undefined, keep: KeepAs, spare = stays): () => void {
    const there = get(keep);
    if (old === undefined || (there !== undefined && spare(there, old, keep))) return () => {};
    set(keep, old);
    return () => { if (there === undefined) storage?.removeItem(slotKey(game, keep)); else set(keep, there); };
  }
  /** Das andere Spiel oder der Stand eines anderen Tabs. Wirft, wenn er sich nicht aufheben lässt. */
  function keepGame(keep: KeepAs | undefined): () => void {
    if (keep === "vorher") return keepOld(get("auto"), "vorher");
    return overtaken() ? keepOld(get("auto"), "vorher", (there, old) => stays(there, old, "vorher") || covers(there, old)) : () => {};
  }
  /** `raum` ist eine Zugabe: Fehlt dafür der Platz, zählt der laufende Stand mehr. Dorthin gehört nur, was diese Seite selbst kennt. */
  function keepRoom(): () => void {
    try { return keepOld(mine, "raum"); } catch { return () => {}; }
  }
  function replace(record: SaveRecord, keep: KeepAs | undefined) {
    const text = JSON.stringify(record), undoGame = keepGame(keep), undoRoom = keep === "raum" ? keepRoom() : undefined;
    try {
      // Passt erst mit der Kopie in `raum` nichts mehr hinein, geht es ohne sie noch einmal.
      try { set("auto", text); } catch (e) { if (!undoRoom) throw e; undoRoom(); set("auto", text); }
    } catch (e) { undoGame(); throw e; }
    mine = text;
  }
  /** Was in `auto` liegt und was es in `vorher` ersetzte, `undefined`: Es käme nicht dorthin. */
  function move(): { old: string; there: string | undefined } | undefined {
    const old = peek("auto"), there = peek("vorher");
    return old === undefined || (there !== undefined && stays(there, old, "vorher")) ? undefined : { old, there };
  }
  return {
    read(slot) {
      const text = peek(slot);
      return text === undefined ? undefined : readRecord(text, game);
    },
    save(record, keep) {
      try { replace(record, keep); return undefined; } catch (e) { return storageError(e); }
    },
    put(slot, record) {
      try { set(slot, JSON.stringify(record)); return undefined; } catch (e) { return storageError(e); }
    },
    keeps: () => move() !== undefined,
    replaces() { const { old, there } = move() ?? {}; return there !== undefined && there !== old && playedIn(there) >= 0; },
    overtaken,
  };
}
