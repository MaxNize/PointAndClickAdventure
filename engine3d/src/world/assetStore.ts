// Lädt GLB für einzelne Räume und zählt, wer sie braucht: Eine Tür oder der Uhrwerkvogel gehören mehreren Räumen und werden
// einmal geladen. Der letzte Nutzer gibt sie her. Auf der Grafikkarte räumt die Bühne auf (freeRoom.ts), hier hängt nur, was
// im Hauptspeicher bereitliegt. Was in mehreren Räumen steht, stellt die Bühne als Kopie hin, das Geladene bleibt unberührt.
import { loadGlb, type LoadedAsset } from "./assets.ts";

type Stock = { readonly rooms: Set<string>; readonly asset: Promise<LoadedAsset | undefined> };

export type AssetStore = {
  /**
   * Alles Gebaute aus `ids` für einen Raum. Was fehlt oder nicht lädt, fehlt im Ergebnis, dort steht dann der Graukasten; das
   * nächste `want` versucht es neu. Bricht `signal` ab, wirft es dessen Grund. Worauf noch jemand wartet, lädt weiter.
   */
  want(room: string, ids: Iterable<string>, signal: AbortSignal): Promise<Map<string, LoadedAsset>>;
  /** Der Raum braucht nichts mehr. Erst nach `stage.remove` aufrufen: Danach kommen seine Assets frisch, nicht umgebaut. */
  release(room: string): void;
  /** Assets, die gerade jemand braucht, auch die noch laden */
  readonly count: number;
};

export function createAssetStore(built: readonly string[], load: (url: string) => Promise<LoadedAsset> = loadGlb): AssetStore {
  const stocks = new Map<string, Stock>();
  const leave = (room: string, ids: Iterable<string>) => {
    for (const id of [...ids]) { const s = stocks.get(id); if (s?.rooms.delete(room) && !s.rooms.size) stocks.delete(id); }
  };
  const fetch = (id: string): Stock => {
    const rooms = new Set<string>();
    const stock: Stock = {
      rooms,
      asset: load(`/${id}.glb`).catch((e: unknown) => {
        if (rooms.size) console.error(`asset.load-failed: ${id}.glb lädt nicht, der Graukasten bleibt stehen: ${String(e)}`);
        if (stocks.get(id) === stock) stocks.delete(id);
        return undefined;
      }),
    };
    stocks.set(id, stock);
    return stock;
  };
  return {
    async want(room, ids, signal) {
      signal.throwIfAborted();
      const wanted = [...new Set(ids)].filter((id) => built.includes(id)).map((id) => ({ id, stock: stocks.get(id) ?? fetch(id) }));
      // Ein Abbruch nimmt nur zurück, was dieser Aufruf dazugeholt hat.
      const added = wanted.filter(({ stock }) => !stock.rooms.has(room)).map(({ id, stock }) => { stock.rooms.add(room); return id; });
      const { promise: stopped, reject } = Promise.withResolvers<never>(), stop = () => { leave(room, added); reject(signal.reason as Error); };
      signal.addEventListener("abort", stop, { once: true });
      try {
        const loaded = await Promise.race([stopped, Promise.all(wanted.map(async ({ id, stock }) => [id, await stock.asset] as const))]);
        return new Map(loaded.filter((e): e is readonly [string, LoadedAsset] => e[1] !== undefined));
      } finally { signal.removeEventListener("abort", stop); }
    },
    release(room) { leave(room, stocks.keys()); },
    get count() { return stocks.size; },
  };
}
