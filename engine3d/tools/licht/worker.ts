// Ein Kern: rechnet Stück für Stück, bis keine Probe mehr übrig ist.
import { parentPort, workerData } from "node:worker_threads";
import { createGather, WIDE, type Gathered } from "./gather.ts";
import type { Job, WorkerInput } from "./pool.ts";

const CHUNK = 128;
const { scene, shared: { point: P, normal: N, inside, a, b, c, states, all: bounced, next } } = workerData as WorkerInput, { lit, gather } = createGather(scene);
const S = scene.states, wide = (n = 1) => new Float32Array(WIDE * n), all = new Float32Array(3 * (1 + S)), full = wide(1 + S), first = full.subarray(0, WIDE), rest = full.subarray(WIDE), only = wide(), got: Gathered = { ambient: wide(), near: wide(), far: wide(), states: wide(S), inside: 0 };

parentPort!.on("message", ({ kind, rays, soft, seed }: Job) => {
  for (let from = Atomics.add(next, 0, CHUNK); from < inside.length; from = Atomics.add(next, 0, CHUNK)) {
    for (let i = from, end = Math.min(from + CHUNK, inside.length); i < end; i++) {
      if (kind !== "probe" && inside[i]! > 0.5) continue;
      const o = i * 3, x = P[o]!, y = P[o + 1]!, z = P[o + 2]!, nx = N[o]!, ny = N[o + 1]!, nz = N[o + 2]!;
      if (kind === "lit") { lit(x, y, z, nx, ny, nz, i + seed, soft, all, full, only); a.set(all.subarray(0, 3), i * WIDE); b.set(first, i * WIDE); c.set(only, i * WIDE); states.set(rest, i * S * WIDE); bounced?.set(all.subarray(3), i * S * 3); }
      else { gather(x, y, z, nx, ny, nz, rays, i * 7 + seed, got); a.set(got.ambient, i * WIDE); b.set(got.near, i * WIDE); c.set(got.far, i * WIDE); states.set(got.states, i * S * WIDE); if (kind === "probe") inside[i] = got.inside; }
    }
  }
  parentPort!.postMessage("fertig");
});
