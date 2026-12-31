// Performance-Overlay oben links. Taste L oder Grafikmenü. React legt nur die Felder an, Zahlen und Graph schreibt die Messung selbst.
import { useEffect, useRef, useSyncExternalStore } from "react";
import { innerSize } from "../../app/graphics.ts";
import { usableScale } from "../../render/antialias.ts";
import type { Game } from "../../app/startGame.ts";
import { createFrameMeter } from "../../render/frameMeter.ts";
import { drawGraph } from "./graph.ts";
import "./leistung.css";

/** So oft wechseln die Zahlen und der Graph, in ms */
const TEXT_EVERY = 500, GRAPH_EVERY = 100;
const number = new Intl.NumberFormat("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const ms = (value: number) => (Number.isNaN(value) ? "–" : `${number.format(value)} ms`);
const isMeterKey = (e: KeyboardEvent) => e.key.toLowerCase() === "l" && !e.repeat && !e.ctrlKey && !e.altKey && !e.metaKey;

export function PerformanceMeter({ game }: { game: Game }) {
  const { settings } = game.ctx, on = useSyncExternalStore(settings.subscribe, () => settings.values.meter);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (isMeterKey(e)) settings.set({ meter: !settings.values.meter }); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [settings]);
  return on ? <Panel game={game} /> : null;
}

function Panel({ game }: { game: Game }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const field = (name: string) => box.current!.querySelector<HTMLElement>(`[data-value=${name}]`)!, canvas = box.current!.querySelector("canvas")!;
    const fields = { fps: field("fps"), interval: field("interval"), cpu: field("cpu"), gpu: field("gpu"), worst: field("worst"), size: field("size") };
    let textAt = performance.now(), graphAt = 0;
    const meter = createFrameMeter(game.ctx.renderer, (log) => {
      const now = performance.now();
      if (now - graphAt >= GRAPH_EVERY) { graphAt = now; drawGraph(canvas, log); }
      if (now - textAt < TEXT_EVERY) return;
      textAt = now;
      const { fps, interval, cpu, gpu, worst } = log.summarize(), [width, height] = game.output(), inside = innerSize([width, height], usableScale(game.ctx.renderer, game.ctx.settings.graphics.values.upscale));
      fields.fps.textContent = String(Math.round(fps));
      fields.interval.textContent = ms(interval);
      fields.cpu.textContent = ms(cpu);
      fields.gpu.textContent = ms(gpu);
      fields.worst.textContent = Number.isNaN(worst) ? "–" : `${Math.round(1000 / worst)} FPS`;
      fields.size.textContent = `${width} × ${height}, intern ${inside.join(" × ")}`;
    });
    const why = box.current!.querySelector<HTMLElement>(".leistung__why")!;
    why.textContent = meter.missing ? `GPU: ${meter.missing}` : "";
    const detach = game.setMeter(meter);
    return () => { detach(); meter.dispose(); };
  }, [game]);
  return (
    <div ref={box} className="leistung" data-testid="performance" aria-hidden="true">
      <p className="leistung__fps"><b data-value="fps">–</b> FPS</p>
      <dl>
        <div className="leistung__interval"><dt>Frametime</dt><dd data-value="interval">–</dd></div>
        <div className="leistung__cpu"><dt>CPU</dt><dd data-value="cpu">–</dd></div>
        <div className="leistung__gpu"><dt>GPU</dt><dd data-value="gpu">–</dd></div>
        <div><dt>1% Low</dt><dd data-value="worst">–</dd></div>
      </dl>
      <canvas />
      <p data-value="size" className="leistung__size">–</p>
      <p className="leistung__why" />
    </div>
  );
}
