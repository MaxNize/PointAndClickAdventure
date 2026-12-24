// Misst eine laufende Szene. Zwei Betriebsarten:
// „ausgelastet“: Bild auf Bild ohne requestAnimationFrame, höchstens zwei Bilder zugleich unterwegs. Die Grafik läuft
//   mit vollem Takt, V-Sync und Drosselung spielen keine Rolle. Der Bildabstand ist die echte Dauer eines Bildes.
// „vsync“: requestAnimationFrame wie im Spiel. Zeigt, ob 60 Bilder je Sekunde gehalten werden. Eine unterforderte
//   Grafik senkt hier den Takt, ihre GPU-Zeiten sind dann höher als ausgelastet.
import type { WebGPURenderer } from "three/webgpu";
import { PassTimer } from "./passTimer.ts";
import { stats, type Stats } from "./stats.ts";

export type MeasureMode = "ausgelastet" | "vsync";
export type Measurement = {
  mode: MeasureMode; frames: number;
  /** Abstand zweier Bilder in ms. */
  interval: Stats;
  /** Zeit, die JavaScript je Bild zum Zeichnen braucht. */
  cpu: Stats;
  /** Summe der GPU-Zeiten aller Pässe. */
  gpu: Stats | null;
  passes: Record<string, Stats>;
  drawCalls: number; triangles: number; lost: number;
};

type Fence = () => Promise<void>;

/** Wartet, bis die Grafik alles bisher Abgeschickte gerechnet hat. */
function createFence(renderer: WebGPURenderer): Fence {
  const backend = renderer.backend as { device?: GPUDevice; gl?: WebGL2RenderingContext };
  if (backend.device) return () => backend.device!.queue.onSubmittedWorkDone().then(() => undefined);
  const gl = backend.gl!;
  // Nachrichten statt setTimeout, weil Chromium verschachtelte Zeitgeber auf 4 ms rundet. Zwei Wartende teilen sich den Kanal.
  const channel = new MessageChannel(), waiting: (() => void)[] = [];
  channel.port1.onmessage = () => waiting.shift()?.();
  return async () => {
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)!;
    gl.flush();
    while (gl.clientWaitSync(sync, 0, 0) === gl.TIMEOUT_EXPIRED) {
      await new Promise<void>((resolve) => { waiting.push(resolve); channel.port2.postMessage(0); });
    }
    gl.deleteSync(sync);
  };
}

export type MeasureOptions = { mode: MeasureMode; frames: number; warmup: number; perPass: boolean };

export async function measure(renderer: WebGPURenderer, frame: (dtMs: number) => void, options: MeasureOptions): Promise<Measurement> {
  const { mode, frames, warmup, perPass } = options;
  const fence = createFence(renderer);
  const internals = renderer as unknown as { _nodes: { nodeFrame: { update(): void } } };
  const timer = perPass ? new PassTimer(renderer) : null;
  const intervals: number[] = [], cpu: number[] = [];
  const pending: Promise<Record<string, number> | null>[] = [];
  const inFlight: Promise<void>[] = [];
  let last = 0, drawCalls = 0, triangles = 0;
  for (let i = 0; i < warmup + frames + 1; i++) {
    if (mode === "vsync") await new Promise(requestAnimationFrame);
    else if (inFlight.length >= 2) await inFlight.shift();
    const now = performance.now();
    if (i > warmup) intervals.push(now - last);
    last = now;
    // three zeichnet Pässe höchstens einmal je Bildnummer, und die zählt nur requestAnimationFrame hoch. Ohne diese Zeile
    // würden ausgelastete Bilder den Hauptpass überspringen und viel zu schnell aussehen.
    if (mode === "ausgelastet") { internals._nodes.nodeFrame.update(); renderer.info.reset(); }
    frame(1000 / 60);
    if (i >= warmup) cpu.push(performance.now() - now);
    if (mode === "ausgelastet") inFlight.push(fence());
    drawCalls = renderer.info.render.drawCalls;
    triangles = renderer.info.render.triangles;
    const times = timer?.take();
    // Ohne requestAnimationFrame liest three die Zeitstempel nicht selbst aus.
    (renderer.backend as unknown as { resolveTimestamps(): void }).resolveTimestamps();
    if (times && i >= warmup) pending.push(times);
  }
  await fence();
  const backend = renderer.backend as unknown as { resolveTimestamps(): void };
  const poll = window.setInterval(() => backend.resolveTimestamps(), 5);
  const all = await Promise.all(pending);
  window.clearInterval(poll);
  timer?.dispose();
  const good = all.filter((t) => t !== null);
  const names = [...new Set(good.flatMap((t) => Object.keys(t)))];
  return {
    mode, frames, interval: stats(intervals), cpu: stats(cpu),
    gpu: good.length ? stats(good.map((t) => Object.values(t).reduce((a, b) => a + b, 0))) : null,
    passes: Object.fromEntries(names.map((n) => [n, stats(good.map((t) => t[n] ?? 0))])),
    drawCalls, triangles, lost: all.length - good.length,
  };
}
