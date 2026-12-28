// Nur für Tests: ein Speicher wie der des Browsers und ein Stand der Demo.
import type { SavedState } from "@engine/core/schema/state.ts";
import { FORMAT, type SaveRecord } from "./record.ts";

/** `limit`: Zeichen, die hineinpassen, Schlüssel eingerechnet. Wie im Browser bleibt der alte Wert, wenn der neue nicht passt. */
export function memoryStorage(start: Record<string, string> = {}, limit = Infinity) {
  const map = new Map(Object.entries(start));
  let writes = 0;
  return {
    map,
    get writes() { return writes; },
    getItem: (key: string) => map.get(key) ?? null,
    setItem(key: string, value: string) {
      const size = [...new Map(map).set(key, value)].reduce((n, [k, v]) => n + k.length + v.length, 0);
      if (size > limit) throw Object.assign(new Error("voll"), { name: "QuotaExceededError" });
      writes++;
      map.set(key, value);
    },
    removeItem: (key: string) => void map.delete(key),
  };
}

export const recordOf = (state: SavedState): SaveRecord =>
  ({ format: FORMAT, game: "demo", run: "probe", figure: "lio", savedAt: "2026-12-27T20:00:00.000Z", build: "test", playedMs: 1000, label: { chapter: "Demo", place: "Werkstatt" }, state });
