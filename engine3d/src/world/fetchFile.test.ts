// Dateien holen, wenn die Leitung hakt.
import assert from "node:assert/strict";
import test from "node:test";
import { createFetchFile } from "./fetchFile.ts";

const answer = (status = 200) => new Response(new Uint8Array([1, 2]), { status });
test("FA-E-31: Eine Datei kommt beim dritten Versuch noch an, danach scheitert sie, auch wenn der Server nur nicht antwortet", async () => {
  const waits: number[] = [], delay = (ms: number) => { waits.push(ms); return Promise.resolve(); };
  let calls = 0;
  const third = createFetchFile({ delay, get: () => (++calls < 3 ? Promise.resolve(answer(503)) : Promise.resolve(answer())) });
  assert.equal((await third("/a.glb")).byteLength, 2);
  assert.deepEqual([calls, waits], [3, [500, 2000]]);
  await assert.rejects(createFetchFile({ delay, get: () => Promise.resolve(answer(404)) })("/b.glb"), /antwortet mit 404/);
  const hangs = createFetchFile({ delay, limit: 5, get: (_, { signal }) => new Promise((_done, fail) => signal.addEventListener("abort", () => fail(signal.reason as Error))) });
  const alive = setTimeout(() => {}, 5000);
  await assert.rejects(hangs("/c.glb"), { name: "TimeoutError" });
  clearTimeout(alive);
});

/** Antwort in Stücken von einem Byte, alle `every` ms eines. `pieces` ohne Ende: Danach kommt nichts mehr. */
const drip = (pieces: number, every: number, { ends = true } = {}) => (_: string, { signal }: { signal: AbortSignal }) => Promise.resolve(new Response(new ReadableStream<Uint8Array>({
  start(out) {
    signal.addEventListener("abort", () => { out.error(signal.reason); });
    void (async () => { for (let i = 0; i < pieces && !signal.aborted; i++) { await new Promise((go) => setTimeout(go, every)); if (!signal.aborted) out.enqueue(new Uint8Array([i])); } if (ends && !signal.aborted) out.close(); })();
  },
})));
const now = () => Promise.resolve();

test("FA-E-31: Eine langsame Datei kommt ganz an, auch wenn sie länger braucht als die Frist. Bleibt sie stehen, scheitert sie", async () => {
  let calls = 0;
  const slow = drip(24, 25);
  const bytes = await createFetchFile({ delay: now, limit: 300, get: (url, init) => { calls++; return slow(url, init); } })("/gross.glb");
  assert.deepEqual([[...new Uint8Array(bytes)], calls], [Array.from({ length: 24 }, (_, i) => i), 1]);
  await assert.rejects(createFetchFile({ delay: now, limit: 60, get: drip(2, 5, { ends: false }) })("/steht.glb"), { name: "TimeoutError" });
});

test("FA-E-31: Eine Datei, die hinter einer großen ansteht, läuft nicht ab, solange diese ankommt", async () => {
  let calls = 0, free = () => {};
  const turn = new Promise<void>((go) => { free = go; }), slow = drip(24, 25);
  const get = createFetchFile({ delay: now, limit: 300, get: async (url, init) => {
    if (url === "/gross.glb") return slow(url, init);
    calls++;
    await Promise.race([turn, new Promise((_, fail) => init.signal.addEventListener("abort", () => fail(init.signal.reason as Error)))]);
    return answer();
  } });
  const big = get("/gross.glb").finally(free);
  assert.deepEqual([(await get("/klein.glb")).byteLength, (await big).byteLength, calls], [2, 24, 1]);
});

test("FA-E-61: Unter einem Unterpfad fragt die Seite dort nach, die Meldung nennt weiter den inneren Namen", async () => {
  const asked: string[] = [], get = (status: number) => createFetchFile({ delay: now, base: "/spiel/", get: (url) => { asked.push(url); return Promise.resolve(answer(status)); } });
  await get(200)("/licht/saal.bin");
  assert.deepEqual(asked, ["/spiel/licht/saal.bin"]);
  await assert.rejects(get(404)("/pult.glb"), /^Error: \/pult\.glb antwortet mit 404$/);
});

test("FA-E-61: Kommt statt der Datei die Startseite mit Status 200, fehlt die Datei", async () => {
  const page = () => Promise.resolve(new Response("<!doctype html>", { headers: { "content-type": "text/html; charset=utf-8" } }));
  await assert.rejects(createFetchFile({ delay: now, get: page })("/pult.glb"), /^Error: \/pult\.glb gibt es nicht/);
});
