// Holt eine Datei, die es geben muss. Leitungen haken: Kommt 20 s lang nichts an oder antwortet der Server mit einem Fehler,
// folgen zwei weitere Versuche. Langsam ist nicht kaputt: Jedes Stück setzt die Frist zurück, und zwar für alle Dateien, die
// zugleich laden. Der Browser holt nur wenige nebeneinander, die anderen stehen so lange an und bekommen selbst nichts.
// Nur hier steht, unter welchem Pfad die Seite liegt (FA-E-61). Überall sonst heißt eine Datei `/<id>.glb` oder `/licht/<raum>.bin`,
// auch in Schlüsseln und Meldungen.
const LIMIT = 20_000, AGAIN = [500, 2_000];
/** `/` oder `/ordner/`, von Vite gesetzt. In Node gibt es `import.meta.env` nicht. */
const BASE = (import.meta.env as ImportMetaEnv | undefined)?.BASE_URL ?? "/";
const sleep = (ms: number) => new Promise<void>((go) => setTimeout(go, ms));

export type FetchFile = (url: string) => Promise<ArrayBuffer>;
export function createFetchFile({ get = fetch, delay = sleep, limit = LIMIT, base = BASE }: { base?: string; get?: (url: string, init: { signal: AbortSignal }) => Promise<Response>; delay?: (ms: number) => Promise<void>; limit?: number } = {}): FetchFile {
  /** Wann zuletzt etwas ankam, gleich für welche Datei */
  let news = -Infinity;
  const arrived = () => { news = performance.now(); };
  /** Bricht ab, sobald so lange nichts mehr ankam. */
  const watch = () => {
    const stop = new AbortController(), since = performance.now();
    let timer: ReturnType<typeof setTimeout>;
    const look = () => {
      const left = Math.max(since, news) + limit - performance.now();
      if (left > 0) timer = setTimeout(look, left); else stop.abort(new DOMException(`Seit ${limit / 1000} s kommt nichts mehr an`, "TimeoutError"));
    };
    look();
    return { signal: stop.signal, end: () => clearTimeout(timer) };
  };
  const once = async (url: string) => {
    const { signal, end } = watch();
    try {
      const answer = await get(`${base}${url.replace(/^\//, "")}`, { signal });
      if (!answer.ok) throw new Error(`${url} antwortet mit ${answer.status}`);
      // Manche Server schicken für eine fehlende Datei die Startseite, mit Status 200.
      if (answer.headers.get("content-type")?.startsWith("text/html")) throw new Error(`${url} gibt es nicht, der Server schickt dafür eine Webseite`);
      arrived();
      if (!answer.body) return await answer.arrayBuffer();
      const heard = new TransformStream<Uint8Array, Uint8Array>({ transform(piece, out) { arrived(); out.enqueue(piece); } });
      return await new Response(answer.body.pipeThrough(heard)).arrayBuffer();
    } finally { end(); }
  };
  return async (url) => {
    for (const ms of AGAIN) try { return await once(url); } catch { await delay(ms); }
    return once(url);
  };
}
