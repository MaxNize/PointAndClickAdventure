// Merkt, wen man spielt, über den Neustart hinaus. Was in der Adresse steht, geht vor und wird nicht gespeichert. Den
// Speicher gibt es schon vor der Welt: Gewählt wird auf dem Titel, auch während noch geladen wird.
export const PLAYER_STORE = "kabinett3d.spielfigur";
type Storage = { getItem(key: string): string | null; setItem(key: string, value: string): void };

export type PlayerStore = {
  readonly value: string;
  choose(id: string): void;
  /** Mit dem Kapitel steht die Figur fest: Texte und Merker passten danach nicht mehr zusammen. */
  lock(): void;
  subscribe(listener: () => void): () => void;
};

/** `figur` aus der Adresse, z. B. `figur=vita`. Ob es sie gibt, prüft `createPlayerStore`. */
export const readPlayerAddress = (query: URLSearchParams): { player?: string } => (query.has("figur") ? { player: query.get("figur")! } : {});

type StoreOptions = { /** Spielfiguren des Spiels, die erste ist die Vorgabe */ players: readonly string[]; storage?: Storage | undefined; address?: string | undefined };

export function createPlayerStore({ players, storage, address }: StoreOptions): PlayerStore {
  // Ein Tippfehler in der Adresse soll auffallen, statt still die Vorgabe zu spielen.
  if (address !== undefined && !players.includes(address)) throw new Error(`Unbekannte figur „${address}“. Es gibt: ${players.join(", ")}`);
  let saved: string | undefined, locked = false;
  // Ein gesperrter Speicher (privates Fenster) darf das Spiel nicht aufhalten.
  try { const text = storage?.getItem(PLAYER_STORE); saved = players.find((id) => id === text); } catch { /* bleibt bei der Vorgabe */ }
  let value: string = address ?? saved ?? players[0] ?? "";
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
