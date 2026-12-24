// Lädt GLB für einzelne Räume und zählt, wer sie braucht: Eine Tür oder der Uhrwerkvogel gehören mehreren Räumen und werden
// einmal geladen. Der letzte Nutzer gibt sie her. Auf der Grafikkarte räumt die Bühne auf (freeRoom.ts), hier hängt nur, was
// im Hauptspeicher bereitliegt. Was in mehreren Räumen steht, stellt die Bühne als Kopie hin, das Geladene bleibt unberührt.
import { loadGlb, type LoadedAsset } from "./assets.ts";

/** Ein Aufruf von `want`. Derselbe Raum kann mehrere offen haben: erst vorladen, dann betreten. */
type Claim = { readonly room: string };
type Stock = { readonly claims: Set<Claim>; readonly asset: Promise<LoadedAsset | undefined> };

export type AssetStore = {
  /**
   * Alles Gebaute aus `ids` für einen Raum. Was fehlt oder nicht lädt, fehlt im Ergebnis, dort steht dann der Graukasten; das
   * nächste `want` versucht es neu. Bricht `signal` ab, wirft es dessen Grund. Worauf noch ein anderer Aufruf wartet, auch
   * einer desselben Raums, lädt weiter.
   */
  want(room: string, ids: Iterable<string>, signal: AbortSignal): Promise<Map<string, LoadedAsset>>;
  /** Der Raum braucht nichts mehr, aus keinem seiner Aufrufe. Erst nach `stage.remove` aufrufen: Danach kommen seine Assets frisch, nicht umgebaut. */
  release(room: string): void;
  /** Assets, die gerade jemand braucht, auch die noch laden */
  readonly count: number;
};

export function createAssetStore(built: readonly string[], load: (url: string) => Promise<LoadedAsset> = loadGlb): AssetStore {
  const stocks = new Map<string, Stock>();
  const drop = (gone: (claim: Claim) => boolean) => {
    for (const [id, { claims }] of stocks) {
      for (const claim of claims) if (gone(claim)) claims.delete(claim);
      if (!claims.size) stocks.delete(id);
    }
  };
  const fetch = (id: string): Stock => {
    const claims = new Set<Claim>();
    const stock: Stock = {
      claims,
      asset: load(`/${id}.glb`).catch((e: unknown) => {
        if (claims.size) console.error(`asset.load-failed: ${id}.glb lädt nicht, der Graukasten bleibt stehen: ${String(e)}`);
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
      const claim: Claim = { room }, wanted = [...new Set(ids)].filter((id) => built.includes(id)).map((id) => ({ id, stock: stocks.get(id) ?? fetch(id) }));
      for (const { stock } of wanted) stock.claims.add(claim);
      // Ein Abbruch nimmt nur diesen Aufruf zurück.
      const { promise: stopped, reject } = Promise.withResolvers<never>(), stop = () => { drop((c) => c === claim); reject(signal.reason as Error); };
      signal.addEventListener("abort", stop, { once: true });
      try {
        const loaded = await Promise.race([stopped, Promise.all(wanted.map(async ({ id, stock }) => [id, await stock.asset] as const))]);
        return new Map(loaded.filter((e): e is readonly [string, LoadedAsset] => e[1] !== undefined));
      } finally { signal.removeEventListener("abort", stop); }
    },
    release(room) { drop((c) => c.room === room); },
    get count() { return stocks.size; },
  };
}
