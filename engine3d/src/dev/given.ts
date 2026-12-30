// Der Anfang, den ein Tester gewählt hat: eine Szene aus der Adresse (`?szene=`, FA-DEV-30) oder eine Datei (FA-DEV-31). Die Seite lädt
// dafür neu und beginnt damit wie mit jedem Stand (app/saving/start.ts). Er zählt als neues Spiel, der eigene geht vorher nach `vorher`.
import type { RuntimeError } from "@engine/core/runtime/events.ts";
import { FORMAT, readRecord, type RecordResult } from "../app/saving/record.ts";
import { createOrders } from "../app/saving/start.ts";
import type { Mark } from "./marks.ts";

type TabStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;
type Deps = { game: { id: string; title: string; /** Nur ein durchgehendes Spiel. Sein Stand nennt das Kapitel selbst. */ chapters?: unknown }; build: string; /** Spielfigur für eine Szene */ figure: string; tab: TabStorage | undefined; search: string; /** Setzt die Adresse, ohne neu zu laden */ replace(search: string): void; marks(): Promise<readonly Mark[]> };

const keyOf = (game: string) => `kabinett3d.datei.${game}`;

/** Legt den Text für genau ein Neuladen bereit. */
export function passFile(tab: TabStorage | undefined, game: string, text: string): RuntimeError | undefined {
  try {
    if (!tab) throw new Error("gesperrt");
    tab.setItem(keyOf(game), text);
    return undefined;
  } catch { return { code: "stand.storage", message: "Der Browser gibt die Datei nicht an die neu geladene Seite weiter." }; }
}

function takeFile(tab: TabStorage | undefined, game: string): string | undefined {
  try {
    const text = tab?.getItem(keyOf(game)) ?? undefined;
    tab?.removeItem(keyOf(game));
    return text;
  } catch { return undefined; }
}

/**
 * `undefined`: Die Seite beginnt wie immer. Mit einem Auftrag („Neues Spiel“ oder ein Platz) hat sich der Spieler anders entschieden: Die
 * Szene geht aus der Adresse, sonst führte das nächste Neuladen wieder dorthin statt zum letzten Stand.
 */
export async function takeGiven({ game, build, figure, tab, search, replace, marks }: Deps): Promise<RecordResult | undefined> {
  const text = takeFile(tab, game.id), scene = new URLSearchParams(search).get("szene");
  if (text !== undefined) return readRecord(text, game.id);
  if (scene === null) return undefined;
  if (createOrders(tab, game.id).waiting()) { replace(without(search, ["szene"])); return undefined; }
  const all = await marks(), mark = all.find(({ id }) => id === scene);
  if (!mark) {
    console.warn(`Diese Szenen gibt es: ${all.map(({ id }) => id).join(", ")}`);
    return { ok: false, error: { code: "state.unknown", message: `Die Szene „${scene}“ gibt es nicht. Taste T zeigt alle.` } };
  }
  return { ok: true, record: { format: FORMAT, game: game.id, run: "", figure, savedAt: "", build, playedMs: 0, label: { chapter: game.chapters ? "" : game.title, place: "" }, state: mark.state } };
}

function without(search: string, names: readonly string[]): string {
  const q = new URLSearchParams(search);
  for (const name of names) q.delete(name);
  return q.size ? `?${q}` : "";
}

/** Alles, was einen eigenen Anfang vorgibt: Damit läse die Seite keinen Stand (`usesSaves`). */
const BEGINNINGS = ["room", "flags", "items", "title", "ui", "szene"];

/** Die Adresse für einen gewählten Anfang. Andere Schalter wie `gfx` bleiben. */
export function searchFor(search: string, begin: { szene?: string; figur?: string } = {}): string {
  const q = new URLSearchParams(without(search, BEGINNINGS));
  for (const [name, value] of Object.entries(begin)) q.set(name, value);
  return q.size ? `?${q}` : "";
}

/** Was „Neu laden“ nach dem Verlust der Grafikkarte bringt (ui/loss/DeviceLost.tsx): an einer Szene nicht den letzten Stand. Sonst `undefined`. */
export const afterLoss = (search: string, given: RecordResult | undefined): string | undefined =>
  given?.ok && new URLSearchParams(search).has("szene") ? " Das Spiel beginnt danach wieder an der Szene aus der Adresse." : undefined;
