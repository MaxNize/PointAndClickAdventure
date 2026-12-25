// Öffnet Lichtdateien in einem eigenen Rechenfaden (light.worker.ts). Einer für das ganze Spiel, er entsteht mit der ersten Datei.
import { parseLight, type LightFile } from "./lightFile.ts";
import type { LightAnswer, LightJob } from "./light.worker.ts";

export type OpenLight = (json: unknown, bin: ArrayBuffer) => Promise<LightFile>;
export function createLightReader(start = () => new Worker(new URL("./light.worker.ts", import.meta.url), { type: "module" })): OpenLight {
  const jobs = new Map<number, { done(bin: ArrayBuffer): void; fail(e: Error): void }>();
  let worker: Worker | undefined, next = 0;
  const open = () => {
    const made = start();
    made.onmessage = ({ data: { id, bin, error } }: MessageEvent<LightAnswer>) => { const job = jobs.get(id); jobs.delete(id); if (bin) job?.done(bin); else job?.fail(new Error(error)); };
    // Startet er nicht, scheitern alle offenen Dateien, und die nächste versucht es mit einem neuen.
    made.onerror = (e) => { worker = undefined; for (const { fail } of jobs.values()) fail(new Error(`Rechenfaden: ${e.message}`)); jobs.clear(); };
    return made;
  };
  return async (json, bin) => {
    worker ??= open();
    const id = next++, plain = new Promise<ArrayBuffer>((done, fail) => jobs.set(id, { done, fail }));
    worker.postMessage({ id, json, bin } satisfies LightJob, [bin]);
    return parseLight(json, await plain);
  };
}
