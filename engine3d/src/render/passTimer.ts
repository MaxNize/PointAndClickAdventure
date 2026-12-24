// GPU-Zeit je Pass. three bietet nur `GPUTimer` für einen ganzen Abschnitt. Hier bekommt jeder Renderpass eine eigene
// Messung. Bei WebGPU schreibt jeder Pass genau ein Zeitstempelpaar. WebGL2 kennt nur eine laufende Abfrage, deshalb
// wird die äußere Messung angehalten, während ein innerer Pass (z. B. eine Schattenkarte) läuft.
// Nur zum Messen: greift in Interna des Backends von three 0.188 ein.
import type { WebGPURenderer } from "three/webgpu";

type Timer = object;
type Pool = { beginTimer(): Timer; endTimer(t: Timer): Promise<Timer>; getDuration(t: Timer): number | null };
type Backend = {
  isWebGPUBackend?: boolean; hasTimestamp?: boolean; timestampQueryPool: Pool | null; createTimestampQueryPool(): Pool;
  beginRender(ctx: object): void; finishRender(ctx: object): void;
};
type Entry = { name: string; parts: Promise<number | null>[]; running: Timer | null };

type Scene = { name?: string; type?: string };
type Internals = { _renderScene(scene: Scene, ...rest: unknown[]): unknown };

export type PassTimes = Record<string, number>;

/** Lesbarer Name: Schattenkarten, Hauptpass und Effekte tragen in three einen Szenen- oder Quad-Namen. */
export function passName(scene: Scene | undefined): string {
  const name = scene?.name ?? "";
  if (/shadow/i.test(name)) return name;
  return name || (scene?.type === "Scene" ? "Hauptpass" : "ohne Namen");
}

/** Ordnet einen Pass einer Zeile der Messtabelle zu. */
export function passGroup(name: string): string {
  if (/shadow/i.test(name)) return "Schatten";
  if (/^AO|GTAO/i.test(name)) return "Umgebungsverdeckung";
  if (/godray/i.test(name)) return "Lichtbahnen";
  if (/SSR|reflection/i.test(name)) return "Ölspiegelung";
  if (/TRAA/i.test(name)) return "Zeitliche Glättung";
  if (/bloom/i.test(name)) return "Leuchten";
  if (/DoF|depth of field|gaussian/i.test(name)) return "Tiefenschärfe";
  if (/RTT/.test(name)) return "Zusammensetzen";
  if (/Render Pipeline/.test(name)) return "Ausgabe";
  return name;
}

export class PassTimer {
  readonly supported: boolean;
  #backend: Backend;
  /** Szenen der gerade laufenden, verschachtelten Renderaufrufe. */
  #scenes: Scene[] = [];
  #stack: Entry[] = [];
  #frame: Entry[] = [];
  #restore: () => void;

  constructor(renderer: WebGPURenderer) {
    const backend = (this.#backend = renderer.backend as unknown as Backend);
    this.supported = backend.hasTimestamp !== false;
    const internals = renderer as unknown as Internals, renderScene = internals._renderScene;
    const { beginRender, finishRender } = backend;
    if (this.supported) {
      backend.timestampQueryPool ??= backend.createTimestampQueryPool();
      internals._renderScene = (scene, ...rest) => {
        this.#scenes.push(scene);
        try { return renderScene.call(renderer, scene, ...rest); } finally { this.#scenes.pop(); }
      };
      backend.beginRender = (ctx) => this.#begin(() => beginRender.call(backend, ctx));
      backend.finishRender = (ctx) => this.#finish(() => finishRender.call(backend, ctx));
    }
    this.#restore = () => { backend.beginRender = beginRender; backend.finishRender = finishRender; internals._renderScene = renderScene; };
  }

  #start(entry: Entry): void { entry.running = this.#backend.timestampQueryPool!.beginTimer(); }
  #stop(entry: Entry): void {
    if (!entry.running) return;
    const pool = this.#backend.timestampQueryPool!;
    entry.parts.push(pool.endTimer(entry.running).then((t) => pool.getDuration(t)));
    entry.running = null;
  }

  #begin(run: () => void): void {
    const entry: Entry = { name: passName(this.#scenes.at(-1)), parts: [], running: null };
    this.#frame.push(entry);
    if (this.#backend.isWebGPUBackend) {
      // Der Pass holt sein Zeitstempelpaar in beginRender. Danach darf die Messung schon enden.
      this.#start(entry);
      run();
      this.#stop(entry);
      return;
    }
    const outer = this.#stack.at(-1);
    if (outer) this.#stop(outer);
    this.#stack.push(entry);
    this.#start(entry);
    run();
  }

  #finish(run: () => void): void {
    run();
    if (this.#backend.isWebGPUBackend) return;
    const entry = this.#stack.pop();
    if (entry) this.#stop(entry);
    const outer = this.#stack.at(-1);
    if (outer) this.#start(outer);
  }

  /** Zeiten aller Pässe seit dem letzten Aufruf, nach Gruppe summiert, in Millisekunden. `null`, wenn eine Abfrage verloren ging. */
  async take(): Promise<PassTimes | null> {
    const frame = this.#frame;
    this.#frame = [];
    const times: PassTimes = {};
    for (const { name, parts } of frame) {
      const values = await Promise.all(parts);
      if (values.includes(null)) return null;
      const group = passGroup(name);
      times[group] = (times[group] ?? 0) + values.reduce<number>((a, b) => a + (b ?? 0), 0);
    }
    return times;
  }

  dispose(): void { this.#restore(); }
}
