// Modelle und Bildchen der Gegenstände. Was beim Laden schon in der Tasche liegt, übersetzt und zeichnet sie neben dem Startraum,
// bevor es einen Titel gibt. So steht jedes Bildchen im ersten Bild, das man sieht. Alles andere holt fill.ts im Spiel nach.
import { CustomToneMapping, NodeMaterial, NoColorSpace, QuadMesh, RenderTarget, SRGBColorSpace, UnsignedByteType } from "three/webgpu";
import { renderOutput, texture, uv, vec2, vec4 } from "three/tsl";
import { itemModels } from "../../app/gameModels.ts";
import { loadGlb } from "../../world/assets.ts";
import type { WorldContext } from "../../world/context.ts";
import { afterStart, type Opening } from "../../world/layer.ts";
import type { Job } from "./order.ts";
import { createShowcase } from "./showcase.ts";

/** So lange (ms) wartet der Titel noch auf die Tasche, wenn sonst alles steht. Eine Datei, die hängt, bräuchte eine Minute. */
const PATIENCE = 5000;
const sleep = (ms: number) => new Promise<void>((go) => setTimeout(go, ms));

/** Fächer mit gerader Kantenlänge, damit eine Größenänderung nicht jedes Mal neuen Speicher braucht. Das größte Bildchen auf der Seite bestimmt sie, das ist meist der Splitter. */
export const cellSize = () => { const slot = Math.max(0, ...[...document.querySelectorAll<HTMLElement>(".inventory__icon")].map((e) => e.offsetWidth)) || 82; return Math.min(256, Math.max(64, Math.ceil((slot * Math.min(2, devicePixelRatio)) / 16) * 16)); };

export type Bag = ReturnType<typeof createBag>;

/** `built`: welche GLB es gibt. `opening`: Beginnt eine Schicht von vorn, legt erst ihr Startraum die Gegenstände in die Tasche, hinter dem Titel sollen sie schon bereit sein. `glb` und `make`: woher Modell und Vitrine kommen, für Tests */
export function createBag({ renderer, host: { runtime } }: Pick<WorldContext, "renderer" | "host">, { built, opening, glb = (url) => loadGlb(url), make = createShowcase }: { built: readonly string[]; opening?: Opening | undefined; glb?: (url: string) => ReturnType<typeof loadGlb>; make?: typeof createShowcase }) {
  const items = itemModels(runtime.content).filter((id) => built.includes(id));
  const showcase = make(renderer, Math.max(1, items.length));
  const flat = new RenderTarget(4, 4, { type: UnsignedByteType, colorSpace: NoColorSpace, depthBuffer: false, generateMipmaps: false });
  // Dieselbe Farbabbildung wie im Spiel. Ausgelesen kommt bei WebGL2 die unterste Zeile zuerst.
  const upsideDown = (renderer.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend !== true;
  const material = new NodeMaterial(), pixel = texture(showcase.row.texture, upsideDown ? vec2(uv().x, uv().y.oneMinus()) : uv());
  material.fragmentNode = vec4(renderOutput(vec4(pixel.rgb.div(pixel.a.max(1e-4)), 1), CustomToneMapping, SRGBColorSpace).rgb, pixel.a);
  const quad = new QuadMesh(material);

  /** Stellplätze der Gegenstände in der Tasche */
  const carried = () => { const { inventory } = afterStart(opening, runtime.state); return new Set(items.flatMap((id, i) => ((inventory.get(id) ?? 0) > 0 ? [i] : []))); };
  let queue: Promise<unknown> = Promise.resolve();
  /** Alle Fächer aus `slots` als ein Bild, jedes an seinem Platz, mit `own` nur dieses eine Fach. Es gibt nur ein Ziel, deshalb eins nach dem anderen. */
  const picture = (slots: ReadonlySet<number>, cell: number, angle: (slot: number) => number, own?: number): Promise<ImageData> => {
    const shot = async () => {
      showcase.drawRow(slots, cell, angle);
      const { width, height } = showcase.row, before = renderer.getRenderTarget();
      flat.setSize(width, height);
      renderer.setRenderTarget(flat);
      quad.render(renderer);
      renderer.setRenderTarget(before);
      const [left, wide] = own === undefined ? [0, width] : [own * cell, cell];
      const bytes = await renderer.readRenderTargetPixelsAsync(flat, left, 0, wide, height);
      return new ImageData(new Uint8ClampedArray(bytes.buffer as ArrayBuffer, bytes.byteOffset, wide * height * 4), wide, height);
    };
    const next = queue.then(shot);
    queue = next.catch(() => {});
    return next;
  };

  const models = new Map<number, Promise<void>>(), done = { row: new Set<number>(), large: new Set<number>() };
  /** Erstes Bild je Gegenstand, nur sein eigenes Fach. Kommt einer neu in die Tasche, zeigt es ihn, bis er im laufenden Bild steht. */
  const stills = new Map<number, ImageData>();
  /** Lädt ein Modell und stellt es in die Vitrine. Scheitert das, beginnt der nächste Aufruf von vorn. */
  const load = (slot: number) => {
    let model = models.get(slot);
    if (!model) {
      models.set(slot, (model = glb(`/${items[slot]}.glb`).then((asset) => showcase.add(slot, asset))));
      model.catch(() => models.delete(slot));
    }
    return model;
  };
  const keep = async (slot: number) => { stills.set(slot, await picture(new Set([slot]), cellSize(), () => 0, slot)); done.row.add(slot); };
  /** Ab hier sieht jemand zu. Was jetzt erst geladen ist, übernimmt fill.ts mit seinen Pausen. */
  let watched = false;
  /** Jeder für sich, damit einer, der fehlt oder hängt, die anderen nicht aufhält. Netze ohne Pausen, hinter dem Ladebildschirm stört kein Halt. */
  const pack = async (slot: number) => {
    await load(slot);
    if (watched) return;
    showcase.light();
    await showcase.compileRow(new Set([slot]));
    await keep(slot);
  };
  const packing = Promise.allSettled([...carried()].map(pack));
  return {
    items, showcase, carried, picture, stills, done, load,
    /** Wartet auf die Tasche, aber nicht länger als `patience`. Was dann fehlt oder gescheitert ist, holt fill.ts im Spiel nach und meldet den Fehler. */
    async packed(patience: Promise<unknown> = sleep(PATIENCE)) { await Promise.race([packing, patience]); watched = true; },
    /** Ein Stück Arbeit im laufenden Spiel, vor jedem Netz wartet `rest`, bis nichts mehr stocken darf */
    async prepare({ slot, where }: Job, turn: () => Promise<void>, rest: () => Promise<void>) {
      await showcase.compile(slot, where, rest);
      await turn();
      if (where === "row") return keep(slot);
      showcase.drawLarge(slot, 64, 0, 0, 1);
      done.large.add(slot);
    },
  };
}
