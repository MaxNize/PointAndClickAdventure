// Bildzeit, CPU- und GPU-Zeit der letzten Bilder für das Performance-Overlay. Gibt es nur, solange die Anzeige an ist. Alles liegt
// in festen Feldern, je Bild entsteht nichts Neues.
import type { WebGPURenderer } from "three/webgpu";
import { createGpuTime, type GpuTime } from "./gpuTime.ts";

/** Bilder im Gedächtnis: 10 s bei 60 je Sekunde, daraus kommt das langsamste Hundertstel. */
export const KEPT_FRAMES = 600;

/** Nach so vielen Mitteln ohne neue GPU-Zeit steht dort keine Zahl mehr. */
const GPU_SILENT = 4;

/** Alles in ms, `NaN` heißt nicht gemessen. */
export type FrameSummary = { fps: number; interval: number; cpu: number; gpu: number; /** Mittel des langsamsten Hundertstels der Bilder */ worst: number };

export class FrameLog {
  readonly interval = new Float32Array(KEPT_FRAMES);
  readonly cpu = new Float32Array(KEPT_FRAMES);
  readonly gpu = new Float32Array(KEPT_FRAMES).fill(NaN);
  /** Zahl aller Bilder bisher. Bild `n` liegt an der Stelle `n % KEPT_FRAMES`. */
  frames = 0;
  #summed = 0;
  /** GPU-Zeiten, die seit dem letzten Mittel eintrafen, und wie viele Mittel seither leer blieben */
  #gpuSum = 0;
  #gpuCount = 0;
  #gpuSilent = 0;
  #sorted = new Float32Array(KEPT_FRAMES);
  readonly #summary: FrameSummary = { fps: NaN, interval: NaN, cpu: NaN, gpu: NaN, worst: NaN };

  add(interval: number, cpu: number): void {
    const at = this.frames++ % KEPT_FRAMES;
    this.interval[at] = interval; this.cpu[at] = cpu; this.gpu[at] = NaN;
  }
  /** Die GPU-Zeit kommt erst einige Bilder später. */
  addGpu(frame: number, ms: number): void {
    this.#gpuSum += ms; this.#gpuCount++;
    if (frame < this.frames && frame > this.frames - KEPT_FRAMES) this.gpu[frame % KEPT_FRAMES] = ms;
  }

  /** Mittel seit dem letzten Aufruf. Gibt immer dasselbe Objekt zurück. */
  summarize(): FrameSummary {
    const from = Math.max(this.#summed, this.frames - KEPT_FRAMES), count = this.frames - from, out = this.#summary;
    if (!count) return out;
    let interval = 0, cpu = 0;
    for (let i = from; i < this.frames; i++) {
      const at = i % KEPT_FRAMES;
      interval += this.interval[at]!; cpu += this.cpu[at]!;
    }
    this.#summed = this.frames;
    out.interval = interval / count; out.fps = 1000 / out.interval; out.cpu = cpu / count;
    // Unter Last kommt eine halbe Sekunde lang auch einmal nichts an. Dann gilt der letzte Wert weiter, aber nicht lange.
    if (this.#gpuCount) { out.gpu = this.#gpuSum / this.#gpuCount; this.#gpuSilent = 0; } else if (++this.#gpuSilent >= GPU_SILENT) out.gpu = NaN;
    this.#gpuSum = this.#gpuCount = 0;
    const kept = Math.min(this.frames, KEPT_FRAMES), slow = Math.ceil(kept / 100);
    this.#sorted.fill(0);
    this.#sorted.set(this.interval);
    this.#sorted.sort();
    let sum = 0;
    for (let i = 1; i <= slow; i++) sum += this.#sorted[KEPT_FRAMES - i]!;
    out.worst = sum / slow;
    return out;
  }
}

export type FrameMeter = {
  readonly log: FrameLog;
  /** Siehe `GpuTime.missing` */
  readonly missing: string | undefined;
  /** Um jedes gezeichnete Bild. `interval`: Abstand zum vorigen in ms */
  begin(interval: number): void;
  end(): void;
  dispose(): void;
};

/** `drawn` läuft nach jedem Bild, schon außerhalb der gemessenen Zeit. */
export function createFrameMeter(renderer: WebGPURenderer, drawn: (log: FrameLog) => void): FrameMeter {
  const log = new FrameLog(), gpu: GpuTime = createGpuTime(renderer, (frame, ms) => log.addGpu(frame, ms));
  let interval = 0, start = 0, paused = true;
  // Nach einer Pause im Hintergrund wäre der Abstand kein Bild, sondern die Pause. Dasselbe gilt für das erste Bild.
  const pause = () => { paused = true; };
  document.addEventListener("visibilitychange", pause);
  return {
    log, missing: gpu.missing,
    begin(since) { interval = since; start = performance.now(); if (!paused) gpu.begin(log.frames); },
    end() {
      gpu.end();
      const cpu = performance.now() - start;
      if (paused) { paused = false; return; }
      log.add(interval, cpu);
      drawn(log);
    },
    dispose() { document.removeEventListener("visibilitychange", pause); gpu.dispose(); },
  };
}
