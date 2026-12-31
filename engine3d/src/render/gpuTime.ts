// GPU-Zeit ganzer Bilder für das Performance-Overlay. `passTimer.ts` misst einzelne Pässe zum Vergleichen und sieht kein Compute,
// hier zählt nur die Summe, aber mit allem: auch der Kantenfilter (`fsr`) rechnet in Compute, an three vorbei.
// WebGPU: Jeder Pass schreibt Anfang und Ende in einen eigenen, festen Vorrat. Gezählt wird die Zeit, in der mindestens ein Pass
// lief. Pausen, in denen die Grafik auf den Prozessor wartet, zählen nicht. Es ist höchstens ein Bild unterwegs, die Bilder
// dazwischen bleiben ohne Messung.
// WebGL2: eine einzige Abfrage über das ganze Bild, Compute gibt es dort nicht.
// Greift in Interna des Backends von three 0.188 ein, aber nur, solange ein Bild gemessen wird.
import type { WebGPURenderer } from "three/webgpu";

type Pool = { querySet: GPUQuerySet; allocateQueries(): number | null; resolveQueries(): void };
type Backend = {
  isWebGPUBackend?: boolean; device?: GPUDevice; hasTimestamp?: boolean; timestampQueryPool: Pool | null;
  beginTimer(): object | null; endTimer(t: object | null): Promise<{ delta: number } | null>;
};

export type GpuTime = {
  /** Warum es keine Zeiten gibt. `undefined`: Es gibt welche. */
  readonly missing: string | undefined;
  /** Beginnt ein Bild. Ist das vorige Ergebnis noch nicht da, wird dieses nicht gemessen. */
  begin(frame: number): void;
  end(): void;
  dispose(): void;
};
type Listener = (frame: number, ms: number) => void;

/** Feste Zahlen aus der Beschreibung von WebGPU, die Typen von three kennen die Namen nicht. */
const USAGE = { MAP_READ: 0x1, COPY_SRC: 0x4, COPY_DST: 0x8, QUERY_RESOLVE: 0x200 }, MAP_FOR_READING = 0x1;
/** So viele Pässe eines Bildes finden Platz, im Spiel sind es um 40. */
const MAX_PASSES = 128;
const NO_STAMPS = "Der Browser gibt keine Zeitstempel heraus";

/**
 * Zeit in ms, in der mindestens einer von `count` Pässen lief. `stamps`: je Pass Anfang und Ende als 64-Bit-Zahl in ns, untere
 * Hälfte zuerst. `starts` und `ends` sind Arbeitsspeicher.
 */
export function busyTime(stamps: Uint32Array, count: number, starts: Float64Array, ends: Float64Array): number {
  let used = 0;
  for (let i = 0; i < count; i++) {
    const start = stamps[i * 4]! + stamps[i * 4 + 1]! * 2 ** 32, end = stamps[i * 4 + 2]! + stamps[i * 4 + 3]! * 2 ** 32;
    // Ein Pass, der nie lief, hinterlässt Nullen.
    if (!start || end <= start) continue;
    let at = used++;
    for (; at > 0 && starts[at - 1]! > start; at--) { starts[at] = starts[at - 1]!; ends[at] = ends[at - 1]!; }
    starts[at] = start;
    ends[at] = end;
  }
  let sum = 0, until = 0;
  for (let i = 0; i < used; i++) {
    if (ends[i]! <= until) continue;
    sum += ends[i]! - Math.max(until, starts[i]!);
    until = ends[i]!;
  }
  return sum / 1e6;
}

function createGpuStamps(backend: Backend, device: GPUDevice, listener: Listener): GpuTime {
  const bytes = MAX_PASSES * 16, querySet = device.createQuerySet({ label: "leistung", type: "timestamp", count: MAX_PASSES * 2 });
  const resolved = device.createBuffer({ label: "leistung", size: bytes, usage: USAGE.QUERY_RESOLVE | USAGE.COPY_SRC });
  const readable = device.createBuffer({ label: "leistung", size: bytes, usage: USAGE.COPY_DST | USAGE.MAP_READ });
  const starts = new Float64Array(MAX_PASSES), ends = new Float64Array(MAX_PASSES);
  const writes = { querySet, beginningOfPassWriteIndex: 0, endOfPassWriteIndex: 1 };
  let passes = 0, full = false, frame = 0, armed = false, busy = false, gone = false, before: Pool | null = null;
  // three fragt je Pass hier nach einem Platz.
  const pool: Pool = { querySet, resolveQueries() {}, allocateQueries() { if (passes === MAX_PASSES) { full = true; return null; } return passes++ * 2; } };
  const encoders = GPUCommandEncoder.prototype, beginCompute = encoders.beginComputePass;
  /** Rechenpässe, die nicht über three laufen, bekommen ihren Platz hier. */
  function beginMeasured(this: GPUCommandEncoder, descriptor?: GPUComputePassDescriptor): GPUComputePassEncoder {
    const at = descriptor?.timestampWrites ? null : pool.allocateQueries();
    if (at === null) return beginCompute.call(this, descriptor);
    writes.beginningOfPassWriteIndex = at;
    writes.endOfPassWriteIndex = at + 1;
    return beginCompute.call(this, { ...descriptor, timestampWrites: writes });
  }
  const disarm = () => { armed = false; backend.timestampQueryPool = before; before = null; encoders.beginComputePass = beginCompute; };
  const free = () => { querySet.destroy(); resolved.destroy(); readable.destroy(); };
  return {
    missing: undefined,
    begin(at) {
      if (busy || armed || gone) return;
      frame = at; passes = 0; full = false; armed = true;
      before = backend.timestampQueryPool;
      backend.timestampQueryPool = pool;
      encoders.beginComputePass = beginMeasured;
    },
    end() {
      if (!armed) return;
      disarm();
      if (!passes || full) return;
      const count = passes, encoder = device.createCommandEncoder({ label: "leistung" });
      encoder.resolveQuerySet(querySet, 0, count * 2, resolved, 0);
      encoder.copyBufferToBuffer(resolved, 0, readable, 0, count * 16);
      device.queue.submit([encoder.finish()]);
      busy = true;
      readable.mapAsync(MAP_FOR_READING, 0, count * 16).then(() => {
        const ms = busyTime(new Uint32Array(readable.getMappedRange(0, count * 16)), count, starts, ends);
        readable.unmap();
        busy = false;
        // Lief kein Pass mit gültigen Stempeln, ist das keine Messung.
        if (gone) free(); else if (ms > 0) listener(frame, ms);
      }, () => { busy = false; });
    },
    dispose() { if (gone) return; gone = true; if (armed) disarm(); if (!busy) free(); },
  };
}

function createQuery(backend: Backend, listener: Listener): GpuTime {
  let running: object | null = null, frame = 0, busy = false, gone = false;
  return {
    missing: undefined,
    begin(at) { if (busy || running || gone) return; frame = at; running = backend.beginTimer(); },
    end() {
      if (!running) return;
      const timer = running;
      running = null;
      busy = true;
      void backend.endTimer(timer).then((time) => { busy = false; if (time && !gone) listener(frame, time.delta); });
    },
    dispose() { gone = true; },
  };
}

/** `listener` bekommt die Zeit einige Bilder später, mit der Nummer aus `begin`. */
export function createGpuTime(renderer: WebGPURenderer, listener: Listener): GpuTime {
  const backend = renderer.backend as unknown as Backend;
  if (!backend.hasTimestamp) return { missing: NO_STAMPS, begin() {}, end() {}, dispose() {} };
  return backend.isWebGPUBackend ? createGpuStamps(backend, backend.device!, listener) : createQuery(backend, listener);
}
