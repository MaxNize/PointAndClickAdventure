// Verteilt die Proben auf alle Kerne. Jeder Kern holt sich das nächste Stück selbst, die Ergebnisse stehen an festen
// Plätzen im geteilten Speicher. Die Zahl der Kerne ändert deshalb nichts am Ergebnis.
import { Worker } from "node:worker_threads";
import type { GatherScene } from "./gather.ts";

export type Job = { /** `probe` sucht Proben, die in etwas stecken, die anderen lassen sie aus. */ kind: "probe" | "lit" | "gather"; rays: number; /** Schattenstrahlen je großer Lampe */ soft: number; seed: number };
/**
 * Ergebnisfelder je Probe, je `WIDE` Zahlen (gather.ts). `lit`: a = alle Lampen, die abprallen, b = ganz gebackene, c = davon nur
 * in der Lichtdatei. `gather`: a = Grundlicht, b = nah, c = fern. `states`: dasselbe je schaltbarer Schicht, hintereinander, bei
 * `lit` die ganz gebackenen. `all` nur bei `lit`: je schaltbarer Schicht 3 Zahlen, alle Lampen, die abprallen.
 */
export type Shared = { states: Float32Array; all?: Float32Array; point: Float32Array; normal: Float32Array; inside: Float32Array; a: Float32Array; b: Float32Array; c: Float32Array; next: Int32Array };
export type WorkerInput = { scene: GatherScene; shared: Shared };

export const share = <T extends Float32Array | Int32Array | Uint8Array>(from: T): T => {
  const Type = from.constructor as new (b: SharedArrayBuffer) => T, out = new Type(new SharedArrayBuffer(from.byteLength));
  out.set(from as never);
  return out;
};

export function createPool(input: WorkerInput, cores: number) {
  const workers = Array.from({ length: Math.max(1, cores) }, () => new Worker(new URL("./worker.ts", import.meta.url), { workerData: input }));
  return {
    run(job: Job): Promise<void> {
      Atomics.store(input.shared.next, 0, 0);
      return Promise.all(workers.map((w) => new Promise<void>((yes, no) => {
        const done = () => { w.off("error", no); yes(); };
        w.once("message", done); w.once("error", no); w.postMessage(job);
      }))).then(() => {});
    },
    close: () => Promise.all(workers.map((w) => w.terminate())),
  };
}
