// Vorrat fertiger Klänge. Jeder wird einmal im Worker berechnet und danach behalten.
import type { Clip } from "./blocks/index.ts";
import { blockOf } from "./blocks/index.ts";
import type { Job } from "./bank.worker.ts";

export type Bank = {
  /** Bestellt einen Baustein mit allen Fassungen. Wer zuerst bestellt, ist zuerst dran. */
  want(name: string): Promise<Clip[]>;
  /** Fertige Fassungen, `undefined` solange noch gerechnet wird */
  get(name: string): readonly Clip[] | undefined;
  dispose(): void;
};

export function createBank(): Bank {
  const worker = new Worker(new URL("./bank.worker.ts", import.meta.url), { type: "module" });
  const jobs = new Map<number, (clip: Clip) => void>(), orders = new Map<string, Promise<Clip[]>>(), ready = new Map<string, Clip[]>();
  let next = 0;
  worker.onmessage = ({ data }: MessageEvent<{ id: number; clip: Clip }>) => { jobs.get(data.id)?.(data.clip); jobs.delete(data.id); };
  worker.onerror = (e) => console.error(`sound.render-failed: ${e.message}`);
  const render = (name: string, variant: number) => new Promise<Clip>((done) => { const id = next++; jobs.set(id, done); worker.postMessage({ id, name, variant } satisfies Job); });
  return {
    want(name) {
      let order = orders.get(name);
      if (!order) {
        order = Promise.all(Array.from({ length: blockOf(name).variants ?? 1 }, (_, v) => render(name, v))).then((clips) => { ready.set(name, clips); return clips; });
        orders.set(name, order);
      }
      return order;
    },
    get: (name) => ready.get(name),
    dispose: () => worker.terminate(),
  };
}
