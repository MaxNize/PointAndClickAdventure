// Merkt, wen man spielt, über den Neustart hinaus. Was in der Adresse steht, geht vor und wird nicht gespeichert. Den
// Speicher gibt es schon vor der Welt: Gewählt wird auf dem Titel, auch während noch geladen wird.
import type { PlayerId } from "./variants.ts";

export const PLAYER_STORE = "kabinett3d.spielfigur";
export const PLAYERS = ["lio", "vita"] as const satisfies readonly PlayerId[];
type Storage = { getItem(key: string): string | null; setItem(key: string, value: string): void };

export type PlayerStore = {
  readonly value: PlayerId;
  choose(id: PlayerId): void;
  /** Mit dem Kapitel steht die Figur fest: Texte und Merker passten danach nicht mehr zusammen. */
  lock(): void;
  subscribe(listener: () => void): () => void;
};

/** `undefined` für alles, was keine Spielfigur ist */
export const readPlayer = (text: string | null | undefined): PlayerId | undefined => PLAYERS.find((id) => id === text);

/** `figur=lio|vita` aus der Adresse. Ein Tippfehler soll auffallen, statt still die Vorgabe zu spielen. */
export function readPlayerAddress(query: URLSearchParams): { player?: PlayerId } {
  const text = query.get("figur"), player = readPlayer(text);
  if (text !== null && !player) throw new Error(`Unbekannte figur „${text}“. Es gibt: ${PLAYERS.join(", ")}`);
  return player ? { player } : {};
}

export function createPlayerStore({ storage, address }: { storage?: Storage | undefined; address?: PlayerId | undefined } = {}): PlayerStore {
  let saved: PlayerId | undefined, locked = false;
  // Ein gesperrter Speicher (privates Fenster) darf das Spiel nicht aufhalten.
  try { saved = readPlayer(storage?.getItem(PLAYER_STORE)); } catch { /* bleibt bei der Vorgabe */ }
  let value: PlayerId = address ?? saved ?? "lio";
  const listeners = new Set<() => void>();
  return {
    get value() { return value; },
    choose(id) {
      if (locked || id === value) return;
      value = id;
      try { storage?.setItem(PLAYER_STORE, id); } catch { /* gilt nur für diese Sitzung */ }
      for (const l of [...listeners]) l();
    },
    lock() { locked = true; },
    subscribe(listener) { listeners.add(listener); return () => void listeners.delete(listener); },
  };
}
