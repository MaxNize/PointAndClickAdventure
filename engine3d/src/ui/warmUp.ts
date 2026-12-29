// Der Browser übersetzt für jede neue Art von Fläche (Verlauf, Schatten, runde Ecke) ein eigenes Programm, je 20 bis 180 ms, und
// hält so lange das Bild an. Damit das nicht mitten im Spiel geschieht, steht beim Laden alles einmal kurz unsichtbar da.
// Neue Teile der Oberfläche mit eigenen Verläufen gehören in `PARTS`.
import { loadOriginal, showDrawing } from "../features/compare/drawing.ts";
import type { WorldContext } from "../world/context.ts";
import type { Opening } from "../world/layer.ts";
import { createBag, type Bag } from "./items/bag.ts";

const ENTRY = `<span class="inventory__icon"><canvas class="item-3d" width="96" height="96"></canvas></span><span class="inventory__name">M</span>`;
const PARTS = `
<ul class="inventory"><li class="inventory__entry">${ENTRY}<span class="inventory__count">2</span></li><li class="inventory__entry" data-focus>${ENTRY}</li></ul>
<ul class="inventory inventory--splitter" data-move="in"><li class="inventory__entry"><span class="shard-case"><span class="shard-flare"></span><span class="shard"><span class="inventory__icon"><canvas class="item-3d" width="96" height="96"></canvas></span></span></span><span class="inventory__count">2</span></li></ul>
<ol class="dialog-choices"><li><button type="button">M</button></li><li><button type="button" data-locked="true">M</button></li></ol>
<div class="context-menu" style="left:40%;top:10%"><div class="context-menu-title">M</div><button type="button" style="--glyph:var(--icon-look)">M</button></div>
<div class="toolbar"><div class="sound-panel"><label><span>M</span><input type="range" style="--fill:0.5"></label><label><span>M <kbd>M</kbd></span><input type="checkbox" role="switch" checked></label></div></div>
<div class="board"><div class="board__tray"><button type="button" class="board__piece" data-chosen="true">M</button><button type="button" class="board__confirm">M</button></div></div>
<div class="item-view"><div class="item-view__sign"><h2>M</h2><p>M</p><small>M</small><button type="button" class="brass-button">M</button></div></div>`;
const DRAWING = `
<div class="compare"><div class="compare__drawing"></div><div class="compare__sign compare__sign--left">M</div><div class="compare__sign compare__sign--right">M</div><div class="compare__hint">M</div><div class="compare__bar"><div class="compare__knob"></div></div></div>`;
/** Länger als das Einblenden der Fächer: Währenddessen zeichnet der Browser mit anderen Programmen als danach. Bilder zählen mit, weil er unter Last länger braucht. */
const WARM_MS = 700, WARM_FRAMES = 12;
/** In so vielen Bildern baut sich ein Aufbau auf. Alles auf einmal hielte das Bild bis zu einer halben Sekunde an, weil der Browser auf alle Programme zugleich wartet. */
const BUILD_FRAMES = 40;

async function stand(html: string, { fill, step }: { fill(box: HTMLElement): (() => void) | void; /** jedes Bild, 0 bis 1 */ step?(box: HTMLElement, share: number): void }): Promise<void> {
  const box = document.createElement("div");
  box.className = "game3d warm-up";
  box.inert = true;
  box.setAttribute("aria-hidden", "true");
  box.innerHTML = html;
  const empty = fill(box);
  const waiting = [...box.querySelectorAll("*")], chunk = Math.max(1, Math.ceil(waiting.length / BUILD_FRAMES));
  for (const e of waiting) e.setAttribute("data-wait", "");
  document.body.append(box);
  while (waiting.length) {
    for (const e of waiting.splice(0, chunk)) e.removeAttribute("data-wait");
    await new Promise(requestAnimationFrame);
  }
  const start = performance.now();
  for (let n = 0; n < WARM_FRAMES || performance.now() - start < WARM_MS; n++) {
    step?.(box, Math.min(1, Math.max(n / WARM_FRAMES / 2, (performance.now() - start) / WARM_MS)));
    await new Promise(requestAnimationFrame);
  }
  empty?.();
  box.remove();
}

/** Zugleich mit dem Startraum: Das Übersetzen der Oberfläche hält das Bild an, und beim Laden stört das niemanden. Ohne Oberfläche geschieht nichts. */
export const startSurface = (ctx: WorldContext, { ui, drawings, ...items }: { ui: boolean; drawings: boolean; built: readonly string[]; opening: Opening | undefined }): { surface: Promise<void>; bag: Bag | undefined } => ({
  surface: ui ? warmUp(ctx, { drawings }).catch((e: unknown) => console.warn(`ui.warm-up-failed: Beim ersten Öffnen kann das Bild kurz stehen: ${String(e)}`)) : Promise.resolve(),
  bag: ui ? createBag(ctx, items) : undefined,
});

/** Danach trägt `<html>` das Attribut `data-warm-surface`, darauf wartet die Auffaltung. Mit den Gegenständen (items/studio.ts) kommt `data-warm` dazu. */
async function warmUp(ctx: WorldContext, { drawings }: { /** Hat das Spiel Zeichnungen? Sonst gibt es keinen Vergleich vorzubereiten. */ drawings: boolean }): Promise<void> {
  await stand(PARTS, { fill: (box) => { for (const c of box.querySelectorAll("canvas")) c.getContext("2d")!.fillRect(20, 20, 50, 50); } });
  if (drawings) {
    const original = await loadOriginal(ctx.stage.active.id);
    await stand(DRAWING, {
      fill: (box) => showDrawing(ctx, original, box.querySelector<HTMLElement>(".compare__drawing")!),
      // Der Schnitt fährt einmal durch: Was er gerade kreuzt, zeichnet der Browser mit eigenen Programmen.
      step: (box, share) => box.querySelector<HTMLElement>(".compare")!.style.setProperty("--share", String(share)),
    });
  }
  document.documentElement.dataset.warmSurface = "";
}
