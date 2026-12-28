// Drehende Gegenstände für alle Bildchen der Oberfläche: Fach, Hand und Auswahl im Menü. Höchstens 30-mal je Sekunde zeichnet
// der Renderer des Spiels alle Gegenstände der Tasche in einem Durchgang. Das kleine Ergebnis wird ausgelesen und in die Fächer
// kopiert, so braucht es keine zweite Grafik und keinen zweiten Kontext, und es geht mit WebGPU und WebGL2 gleich.
import { CustomToneMapping, NodeMaterial, NoColorSpace, QuadMesh, RenderTarget, SRGBColorSpace, UnsignedByteType } from "three/webgpu";
import { renderOutput, texture, uv, vec2, vec4 } from "three/tsl";
import built from "virtual:built-assets";
import { itemModels } from "../../app/gameModels.ts";
import { calmMotion } from "../../app/motion.ts";
import { playArea } from "../../app/playArea.ts";
import type { Game } from "../../app/startGame.ts";
import { titleGate } from "../title/gate.ts";
import { loadGlb } from "../../world/assets.ts";
import { createCalm } from "./calm.ts";
import { createCloseUp, type CloseUp } from "./closeUp.ts";
import { createShowcase, type Showcase } from "./showcase.ts";
import { turnAngle } from "./turntable.ts";

const HZ = 30;
/** Fächer mit gerader Kantenlänge, damit eine Größenänderung nicht jedes Mal neuen Speicher braucht. Das größte Bildchen auf der Seite bestimmt sie, das ist meist der Splitter. */
const cellSize = () => { const slot = Math.max(0, ...[...document.querySelectorAll<HTMLElement>(".inventory__icon")].map((e) => e.offsetWidth)) || 82; return Math.min(256, Math.max(64, Math.ceil((slot * Math.min(2, devicePixelRatio)) / 16) * 16)); };

export type Studio = {
  /** Stellplatz eines Gegenstands, der fertig geladen ist */
  slotOf(item: string): number | undefined;
  readonly showcase: Showcase;
  /** Der Gegenstand groß über dem Raum */
  readonly closeUp: CloseUp;
  /** Alles geladen und einmal gezeichnet */
  readonly ready: Promise<void>;
  /** Wie oft gezeichnet wurde, zum Messen */
  readonly draws: number;
};

function createStudio(game: Game): Studio {
  const { ctx } = game, { renderer } = ctx, items = itemModels(ctx.host.runtime.content).filter((id) => built.includes(id));
  const showcase = createShowcase(renderer, Math.max(1, items.length)), loaded = new Set<number>();
  const flat = new RenderTarget(4, 4, { type: UnsignedByteType, colorSpace: NoColorSpace, depthBuffer: false, generateMipmaps: false });
  // Dieselbe Farbabbildung wie im Spiel. Ausgelesen kommt bei WebGL2 die unterste Zeile zuerst.
  const upsideDown = (renderer.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend !== true;
  const material = new NodeMaterial(), pixel = texture(showcase.row.texture, upsideDown ? vec2(uv().x, uv().y.oneMinus()) : uv());
  material.fragmentNode = vec4(renderOutput(vec4(pixel.rgb.div(pixel.a.max(1e-4)), 1), CustomToneMapping, SRGBColorSpace).rgb, pixel.a);
  const quad = new QuadMesh(material);
  const closeUp = createCloseUp(game, showcase);

  let image: ImageData | undefined, cell = cellSize(), age = Infinity, reading = false, draws = 0, drawn = "";
  /** Das erste Bild mit allen Gegenständen. Ein neuer Gegenstand zeigt es, bis er im laufenden Bild steht. */
  let stills: ImageData | undefined;
  const paint = (canvas: HTMLCanvasElement, slot: number, from = pictured.has(slot) ? image : stills) => {
    if (!from) return;
    const size = from.height;
    if (canvas.width !== size) canvas.width = canvas.height = size;
    canvas.getContext("2d")!.putImageData(from, -slot * size, 0, slot * size, 0, size, size);
  };
  /** Fächer, deren Bild in `image` steht */
  let pictured: ReadonlySet<number> = new Set();
  /** Bildchen der Engine auf der Seite (`svg[data-icon]`). Jedes bekommt eine Leinwand daneben, das SVG weicht ihr. */
  const hosts = () => {
    const out: { canvas: HTMLCanvasElement; slot: number }[] = [];
    for (const svg of document.querySelectorAll<SVGElement>(".game3d svg[data-icon]")) {
      const slot = items.indexOf(svg.dataset.icon!), parent = svg.parentElement!;
      if (!loaded.has(slot) || !stills) continue;
      let canvas = parent.querySelector("canvas");
      if (!canvas) { canvas = document.createElement("canvas"); canvas.className = "item-3d"; canvas.setAttribute("aria-hidden", "true"); parent.append(canvas); paint(canvas, slot); }
      out.push({ canvas, slot });
    }
    return out;
  };
  const draw = async (slots: ReadonlySet<number>, time: number) => {
    reading = true;
    try {
      showcase.drawRow(slots, cell, (i) => turnAngle(calmMotion() ? 0 : time, -0.5 + i * 0.7 * (calmMotion() ? 0 : 1)));
      draws++;
      const width = showcase.row.width, height = showcase.row.height, before = renderer.getRenderTarget();
      flat.setSize(width, height);
      renderer.setRenderTarget(flat);
      quad.render(renderer);
      renderer.setRenderTarget(before);
      const bytes = await renderer.readRenderTargetPixelsAsync(flat, 0, 0, width, height);
      image = new ImageData(new Uint8ClampedArray(bytes.buffer as ArrayBuffer, bytes.byteOffset, width * height * 4), width, height);
      pictured = slots;
      stills ??= image;
      for (const h of hosts()) paint(h.canvas, h.slot);
    } finally { reading = false; }
  };
  let failed = false;
  // Das gezeichnete Bildchen erscheint nie, auch nicht für ein Bild: Der Browser müsste für seine Verläufe erst Programme übersetzen.
  const hidden = document.createElement("style");
  const fail = (e: unknown) => { failed = true; hidden.remove(); for (const h of hosts()) h.canvas.remove(); console.error(`items.draw-failed: Die Gegenstände bleiben gezeichnet: ${String(e)}`); };

  const carried = () => { const { inventory } = ctx.host.runtime.state; return new Set(items.flatMap((id, i) => ((inventory.get(id) ?? 0) > 0 ? [i] : []))); };
  const calm = createCalm({ phase: () => titleGate.view.phase, wanted: () => carried().size > 0, moving: () => game.transit.active });
  const turn = async () => { do await new Promise(requestAnimationFrame); while (!calm()); };
  /** Hält nur an, wenn gerade nichts stocken darf */
  const rest = async () => { if (!calm()) await turn(); };

  // In Portionen, jede in einem eigenen Bild: So sind die Programme übersetzt, bevor der erste Gegenstand in der Tasche liegt, und
  // „Eintreten“ reagiert trotzdem sofort (calm.ts). Was schon in der Tasche liegt, kommt zuerst.
  const ready = (async () => {
    await turn();
    const assets = await Promise.all(items.map((id) => loadGlb(`/${id}.glb`)));
    await turn();
    showcase.light();
    for (const waiting = new Set(assets.keys()); waiting.size;) {
      const slot = [...carried()].find((i) => waiting.has(i)) ?? [...waiting][0]!;
      waiting.delete(slot);
      await turn();
      showcase.add(slot, assets[slot]!);
      await showcase.compile(slot, "row", rest);
      await turn();
      showcase.drawRow(new Set([slot]), cell, () => 0);
      await turn();
      await showcase.compile(slot, "large", rest);
      await turn();
      showcase.drawLarge(slot, 64, 0, 0, 1);
      loaded.add(slot);
    }
    await turn();
    await draw(new Set(loaded), 0);
    hidden.textContent = items.map((id) => `.game3d svg[data-icon="${CSS.escape(id)}"]`).join() + " { display: none; }";
    if (items.length) document.head.append(hidden);
  })();
  // Die Säle warten so lange, sonst stehen die Übersetzer der Grafik Schlange, und das Bild mit ihnen. Damit ruhen auch sie, bis der Titel ruhig steht, und während der Auffaltung.
  game.warmup.after(ready);
  // Darauf warten die Klicktests.
  Promise.all([ready, game.surface]).then(() => { document.documentElement.dataset.warm = ""; }, () => {});
  ready.then(() => {
    game.onFrame(({ dt, time }) => {
      const slots = carried();
      age += dt;
      if (failed || reading || !slots.size) return;
      hosts();
      const stand = `${[...slots].join()} ${calmMotion() ? playArea.now.height : ""}`;
      if (stand === drawn && (calmMotion() || age < 1 / HZ - 0.002)) return;
      if (stand !== drawn || draws % HZ === 0) cell = cellSize();
      drawn = stand;
      age = 0;
      draw(slots, time).catch(fail);
    });
  }, fail);
  return { showcase, closeUp, ready, slotOf: (item) => { const i = items.indexOf(item); return loaded.has(i) ? i : undefined; }, get draws() { return draws; } };
}

const studios = new WeakMap<Game, Studio>();
/** Ein Studio je Spiel, auch wenn React Bauteile doppelt einhängt */
export function studioOf(game: Game): Studio {
  let s = studios.get(game);
  if (!s) studios.set(game, (s = createStudio(game)));
  return s;
}
