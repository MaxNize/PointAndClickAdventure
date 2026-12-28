// Merkt Lautstärke, Stummschaltung und Musik über den Neustart hinaus und hört auf die Taste M.
import type { Settings, SettingsValues } from "../../app/settings.ts";

export const SOUND_STORE = "kabinett-3d.klang";
type Saved = Pick<SettingsValues, "muted" | "volume" | "music">;
type Storage = { getItem(key: string): string | null; setItem(key: string, value: string): void };

/** Nur gültige Werte. Ein kaputter Eintrag zählt wie keiner. */
export function readSaved(text: string | null): Partial<Saved> {
  let raw: unknown;
  try { raw = JSON.parse(text ?? "null"); } catch { return {}; }
  if (typeof raw !== "object" || raw === null) return {};
  const { muted, volume, music } = raw as Record<string, unknown>;
  return {
    ...(typeof muted === "boolean" ? { muted } : {}), ...(typeof music === "boolean" ? { music } : {}),
    ...(typeof volume === "number" && volume >= 0 && volume <= 1 ? { volume } : {}),
  };
}

export function keepSettings(settings: Settings, storage: Storage | undefined): () => void {
  // Ein gesperrter Speicher darf das Spiel nicht aufhalten.
  try { settings.set(readSaved(storage?.getItem(SOUND_STORE) ?? null)); } catch { /* bleibt bei der Vorgabe */ }
  return settings.subscribe(() => {
    const { muted, volume, music } = settings.values;
    try { storage?.setItem(SOUND_STORE, JSON.stringify({ muted, volume, music } satisfies Saved)); } catch { /* gilt nur für diese Sitzung */ }
  });
}

/** Lautstärkeregler auf Verstärkung: quadratisch, damit die Mitte auch halb so laut wirkt */
export const loudness = ({ muted, volume }: Pick<SettingsValues, "muted" | "volume">) => (muted ? 0 : volume * volume * 1.4);

/** Regler und Schalter brauchen kein M, Textfelder schon. */
const writes = (target: { tagName?: string; type?: string } | null) => /^(INPUT|TEXTAREA|SELECT)$/.test(target?.tagName ?? "") && !/^(range|checkbox|radio)$/.test(target?.type ?? "");
export const isMuteKey = (e: Pick<KeyboardEvent, "key" | "ctrlKey" | "altKey" | "metaKey" | "repeat"> & { target: unknown }) =>
  e.key.toLowerCase() === "m" && !e.ctrlKey && !e.altKey && !e.metaKey && !e.repeat && !writes(e.target as { tagName?: string; type?: string } | null);

/** Auch wer nur die Tastatur benutzt, hört das Spiel: Enter und Leertaste drücken Knöpfe, erst dann erlaubt der Browser Ton. */
export const wakes = (e: Pick<KeyboardEvent, "key">) => e.key === "Enter" || e.key === " ";
