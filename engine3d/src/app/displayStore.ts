// Merkt Einstellungen der Anzeige, die nicht zur Bildkette gehören, über den Neustart hinaus. Was in der Adresse steht, geht vor
// und wird nicht gespeichert.
import type { Settings, SettingsValues } from "./settings.ts";

export const DISPLAY_KEY = "kabinett3d.anzeige";
/** Erlaubte Werte je Einstellung. Eine neue Zeile hier genügt, damit sie gemerkt wird. */
const KEPT = { figures: ["dunkel", "farbig"], meter: [false, true] } as const satisfies { [K in keyof SettingsValues]?: readonly SettingsValues[K][] };
export type Display = Pick<SettingsValues, keyof typeof KEPT>;
const KEYS = Object.keys(KEPT) as (keyof Display)[];
type Storage = { getItem(key: string): string | null; setItem(key: string, value: string): void };

/** Nur gültige Werte. Ein kaputter Eintrag zählt wie keiner. */
export function readDisplay(text: string | null): Partial<Display> {
  let raw: unknown;
  try { raw = JSON.parse(text ?? "null"); } catch { return {}; }
  if (typeof raw !== "object" || raw === null) return {};
  return Object.fromEntries(KEYS.flatMap((k) => { const v = (raw as Record<string, unknown>)[k]; return (KEPT[k] as readonly unknown[]).includes(v) ? [[k, v]] : []; }));
}

export function keepDisplay(settings: Settings, storage: Storage | undefined, address: Partial<Display> = {}): () => void {
  let saved: Partial<Display> = {};
  // Ein gesperrter Speicher (privates Fenster) darf das Spiel nicht aufhalten.
  try { saved = readDisplay(storage?.getItem(DISPLAY_KEY) ?? null); } catch { /* bleibt bei der Vorgabe */ }
  settings.set({ ...saved, ...address });
  let before = settings.values;
  return settings.subscribe(() => {
    const now = settings.values, changed = KEYS.filter((k) => now[k] !== before[k]);
    before = now;
    if (!changed.length) return;
    saved = { ...saved, ...Object.fromEntries(changed.map((k) => [k, now[k]])) };
    try { storage?.setItem(DISPLAY_KEY, JSON.stringify(saved)); } catch { /* gilt nur für diese Sitzung */ }
  });
}
