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
