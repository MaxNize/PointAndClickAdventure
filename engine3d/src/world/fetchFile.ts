// Holt eine Datei, die es geben muss. Leitungen haken: Nach 20 s ohne Antwort oder nach einem Fehler folgen zwei weitere Versuche.
const LIMIT = 20_000, AGAIN = [500, 2_000];
const sleep = (ms: number) => new Promise<void>((go) => setTimeout(go, ms));

export type FetchFile = (url: string) => Promise<ArrayBuffer>;
export function createFetchFile({ get = fetch, delay = sleep, limit = LIMIT }: { get?: (url: string, init: { signal: AbortSignal }) => Promise<Response>; delay?: (ms: number) => Promise<void>; limit?: number } = {}): FetchFile {
  const once = async (url: string) => {
    const answer = await get(url, { signal: AbortSignal.timeout(limit) });
    if (!answer.ok) throw new Error(`${url} antwortet mit ${answer.status}`);
    return answer.arrayBuffer();
  };
  return async (url) => {
    for (const ms of AGAIN) try { return await once(url); } catch { await delay(ms); }
    return once(url);
  };
}
