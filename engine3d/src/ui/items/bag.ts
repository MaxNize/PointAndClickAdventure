// Modelle und Bildchen der Gegenstände. Was beim Laden schon in der Tasche liegt, übersetzt und zeichnet sie neben dem Startraum,
// bevor es einen Titel gibt. So steht jedes Bildchen im ersten Bild, das man sieht. Alles andere holt studio.ts im Spiel nach.
import { CustomToneMapping, NodeMaterial, NoColorSpace, QuadMesh, RenderTarget, SRGBColorSpace, UnsignedByteType } from "three/webgpu";
import { renderOutput, texture, uv, vec2, vec4 } from "three/tsl";
import { itemModels } from "../../app/gameModels.ts";
import { loadGlb } from "../../world/assets.ts";
import type { WorldContext } from "../../world/context.ts";
import { afterStart, type Opening } from "../../world/layer.ts";
import type { Job } from "./order.ts";
import { createShowcase } from "./showcase.ts";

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
  /** Alle Fächer aus `slots` als ein Bild, jedes an seinem Platz. Es gibt nur ein Ziel, deshalb eins nach dem anderen. */
  const picture = (slots: ReadonlySet<number>, cell: number, angle: (slot: number) => number): Promise<ImageData> => {
    const shot = async () => {
      showcase.drawRow(slots, cell, angle);
      const { width, height } = showcase.row, before = renderer.getRenderTarget();
      flat.setSize(width, height);
      renderer.setRenderTarget(flat);
      quad.render(renderer);
      renderer.setRenderTarget(before);
      const bytes = await renderer.readRenderTargetPixelsAsync(flat, 0, 0, width, height);
      return new ImageData(new Uint8ClampedArray(bytes.buffer as ArrayBuffer, bytes.byteOffset, width * height * 4), width, height);
    };
    const next = queue.then(shot);
    queue = next.catch(() => {});
    return next;
  };

  const models = new Map<number, Promise<void>>(), done = { row: new Set<number>(), large: new Set<number>() };
  /** Erstes Bild je Gegenstand. Kommt einer neu in die Tasche, zeigt es ihn, bis er im laufenden Bild steht. */
  const stills = new Map<number, ImageData>();
  /** Lädt ein Modell und stellt es in die Vitrine */
  const load = (slot: number) => {
    let model = models.get(slot);
    if (!model) models.set(slot, (model = glb(`/${items[slot]}.glb`).then((asset) => showcase.add(slot, asset))));
    return model;
  };
  const keep = async (slots: ReadonlySet<number>) => {
    const image = await picture(slots, cellSize(), () => 0);
    for (const slot of slots) { stills.set(slot, image); done.row.add(slot); }
  };
  /** Netze ohne Pausen, hinter dem Ladebildschirm stört kein Halt */
  const pack = async () => {
    const slots = carried();
    if (!slots.size) return;
    await Promise.all([...slots].map(load));
    showcase.light();
    await showcase.compileRow(slots);
    await keep(slots);
  };
  return {
    items, showcase, carried, picture, stills, done, load,
    /** Die Tasche von Anfang an. Scheitert etwas, beginnt das Spiel trotzdem: studio.ts versucht es noch einmal und meldet den Fehler. */
    packed: pack().catch(() => {}),
    /** Ein Stück Arbeit im laufenden Spiel, vor jedem Netz wartet `rest`, bis nichts mehr stocken darf */
    async prepare({ slot, where }: Job, turn: () => Promise<void>, rest: () => Promise<void>) {
      await showcase.compile(slot, where, rest);
      await turn();
      if (where === "row") return keep(new Set([slot]));
      showcase.drawLarge(slot, 64, 0, 0, 1);
      done.large.add(slot);
    },
  };
}
