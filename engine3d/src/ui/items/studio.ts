// Drehende Gegenstände für alle Bildchen der Oberfläche: Fach, Hand und Auswahl im Menü. Höchstens 30-mal je Sekunde zeichnet
// der Renderer des Spiels alle Gegenstände der Tasche in einem Durchgang. Das kleine Ergebnis wird ausgelesen und in die Fächer
// kopiert, so braucht es keine zweite Grafik und keinen zweiten Kontext, und es geht mit WebGPU und WebGL2 gleich.
import { calmMotion } from "../../app/motion.ts";
import { playArea } from "../../app/playArea.ts";
import type { Game } from "../../app/startGame.ts";
import { titleGate } from "../title/gate.ts";
import { cellSize, type Bag } from "./bag.ts";
import { createCalm } from "./calm.ts";
import { createCloseUp, type CloseUp } from "./closeUp.ts";
import { nextJob } from "./order.ts";
import { turnAngle } from "./turntable.ts";

const HZ = 30;

export type Studio = {
  /** Stellplatz eines Gegenstands, den man groß ansehen kann */
  slotOf(item: string): number | undefined;
  /** Der Gegenstand groß über dem Raum */
  readonly closeUp: CloseUp;
  /** Alles geladen und einmal gezeichnet */
  readonly ready: Promise<void>;
};

function createStudio(game: Game, bag: Bag): Studio {
  const { items, stills, done, carried } = bag, closeUp = createCloseUp(game, bag.showcase);
  let image: ImageData | undefined, cell = cellSize(), age = Infinity, reading = false, draws = 0, drawn = "";
  /** Fächer, deren Bild in `image` steht. Die anderen zeigen ihr erstes Bild. */
  let pictured: ReadonlySet<number> = new Set();
  const paint = (canvas: HTMLCanvasElement, slot: number) => {
    const from = pictured.has(slot) ? image! : stills.get(slot)!, size = from.height;
    if (canvas.width !== size) canvas.width = canvas.height = size;
    canvas.getContext("2d")!.putImageData(from, -slot * size, 0, slot * size, 0, size, size);
  };
  /** Bildchen der Engine auf der Seite (`svg[data-icon]`). Jedes bekommt eine Leinwand daneben, das SVG weicht ihr. */
  const hosts = () => {
    const out: { canvas: HTMLCanvasElement; slot: number }[] = [];
    for (const svg of document.querySelectorAll<SVGElement>(".game3d svg[data-icon]")) {
      const slot = items.indexOf(svg.dataset.icon!), parent = svg.parentElement!;
      if (!stills.has(slot)) continue;
      let canvas = parent.querySelector("canvas");
      if (!canvas) { canvas = document.createElement("canvas"); canvas.className = "item-3d"; canvas.setAttribute("aria-hidden", "true"); parent.append(canvas); paint(canvas, slot); }
      out.push({ canvas, slot });
    }
    return out;
  };
  const draw = async (slots: ReadonlySet<number>, time: number) => {
    reading = true;
    try {
      image = await bag.picture(slots, cell, (i) => turnAngle(calmMotion() ? 0 : time, -0.5 + i * 0.7 * (calmMotion() ? 0 : 1)));
      draws++;
      pictured = slots;
      for (const h of hosts()) paint(h.canvas, h.slot);
    } finally { reading = false; }
  };
  let failed = false, hiding = 0;
  // Steht das Modell, erscheint das gezeichnete Bildchen nie, auch nicht für ein Bild: Der Browser müsste für seine Verläufe erst Programme übersetzen.
  const hidden = document.createElement("style");
  document.head.append(hidden);
  const hide = () => {
    if (hiding === stills.size) return;
    hiding = stills.size;
    hidden.textContent = [...stills.keys()].map((slot) => `.game3d svg[data-icon="${CSS.escape(items[slot]!)}"]`).join() + " { display: none; }";
  };
  const fail = (e: unknown) => { failed = true; hidden.remove(); for (const h of hosts()) h.canvas.remove(); console.error(`items.draw-failed: Die Gegenstände bleiben gezeichnet: ${String(e)}`); };

  const calm = createCalm({ phase: () => titleGate.view.phase, wanted: () => [...carried()].some((slot) => !done.row.has(slot)), moving: () => game.transit.active });
  const turn = async () => { do await new Promise(requestAnimationFrame); while (!calm()); };
  /** Hält nur an, wenn gerade nichts stocken darf */
  const rest = async () => { if (!calm()) await turn(); };

  // In Portionen, jede in einem eigenen Bild: So sind die Programme übersetzt, bevor der Gegenstand in der Tasche liegt, und
  // „Eintreten“ reagiert trotzdem sofort (calm.ts).
  const ready = (async () => {
    await turn();
    await Promise.all(items.keys().map(bag.load));
    await turn();
    bag.showcase.light();
    for (let job; (job = nextJob(items.length, carried(), done));) { await turn(); await bag.prepare(job, turn, rest); }
  })();
  // Die Säle warten so lange, sonst stehen die Übersetzer der Grafik Schlange, und das Bild mit ihnen. Damit ruhen auch sie, bis der Titel ruhig steht, und während der Auffaltung.
  game.warmup.after(ready);
  // Darauf warten die Klicktests.
  Promise.all([ready, game.surface]).then(() => { document.documentElement.dataset.warm = ""; }, () => {});
  // Was schon steht, bleibt. Nur der Rest behält das gezeichnete Bildchen.
  ready.catch((e: unknown) => console.error(`items.draw-failed: Einzelne Gegenstände bleiben gezeichnet: ${String(e)}`));
  /** Was das laufende Bild zeigt. Steht kein Fach auf der Seite, nichts. */
  const visible = () => { const shown = hosts(); return new Set(shown.length ? [...carried()].filter((slot) => done.row.has(slot)) : []); };
  hide();
  hosts();
  game.onFrame(({ dt, time }) => {
    if (failed) return;
    hide();
    const slots = visible();
    age += dt;
    if (reading || !slots.size) return;
    const stand = `${[...slots].join()} ${calmMotion() ? playArea.now.height : ""}`;
    if (stand === drawn && (calmMotion() || age < 1 / HZ - 0.002)) return;
    if (stand !== drawn || draws % HZ === 0) cell = cellSize();
    drawn = stand;
    age = 0;
    draw(slots, time).catch(fail);
  });
  return { closeUp, ready, slotOf: (item) => { const i = items.indexOf(item); return done.large.has(i) ? i : undefined; } };
}

const studios = new WeakMap<Game, Studio>();
/** Ein Studio je Spiel, auch wenn React Bauteile doppelt einhängt */
export function studioOf(game: Game): Studio {
  let s = studios.get(game);
  if (!s) studios.set(game, (s = createStudio(game, game.bag!)));
  return s;
}
