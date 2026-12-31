// Einstellungen der Darstellung: kleiner Speicher mit Meldung, ohne Bibliothek. Der Spielstand gehört nicht hierher.
import type { Look } from "../world/figureLook.ts";
import { createGraphicsStore, type GraphicsStore } from "./graphicsStore.ts";

export type SettingsValues = {
  /** Alles stumm. Taste M, siehe features/sound */
  muted: boolean;
  /** Gesamtlautstärke 0 bis 1 */
  volume: number;
  /** Musik an oder aus, unabhängig von den Geräuschen */
  music: boolean;
  /** Stellung des 2D/3D-Schiebers: Anteil des Bildes in 2D, 0 = aus */
  compare: number;
  /** Figuren dunkel mit Stufen der Bekanntschaft (Vorgabe) oder farbig (Vita) wie in ihrer Vorlage gemalt */
  figures: Look;
  /** Performance-Overlay oben links. Taste L, siehe src/ui/leistung */
  meter: boolean;
};

export type Settings = {
  readonly values: Readonly<SettingsValues>;
  /** Grafik mit eigenem Speicher und eigenen Regeln: graphics.ts, graphicsStore.ts */
  readonly graphics: GraphicsStore;
  set(change: Partial<SettingsValues>): void;
  /** Passt zu `useSyncExternalStore` mit `() => settings.values`. */
  subscribe(listener: () => void): () => void;
};

export function createSettings(start: Partial<SettingsValues> = {}, graphics: GraphicsStore = createGraphicsStore()): Settings {
  let values: SettingsValues = { muted: false, volume: 0.7, music: true, compare: 0, figures: "dunkel", meter: false, ...start };
  const listeners = new Set<() => void>();
  return {
    graphics,
    get values() { return values; },
    set(change) {
      const next = { ...values, ...change };
      if ((Object.keys(next) as (keyof SettingsValues)[]).every((k) => next[k] === values[k])) return;
      values = next;
      for (const listener of [...listeners]) listener();
    },
    subscribe(listener) { listeners.add(listener); return () => void listeners.delete(listener); },
  };
}
