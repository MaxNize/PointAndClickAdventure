// Die beschriebenen Seiten des Buchs vor der Kamera: abgelesen von der Doppelseite, gemalt, und nach dem Zuklappen wieder frei.
import type { Object3D } from "three/webgpu";
import type { BookView } from "@engine/render/RecipeBook/bookControl.ts";
import { PAGE } from "@engine/render/RecipeBook/layout.ts";
import { PAD } from "./bend.ts";
import { paintPage, paperOf } from "./ink/paint.ts";
import { readPage, readRegister } from "./ink/read.ts";
import { BLANK, type Page } from "./pageMaterial.ts";
import { REGISTER } from "./view.ts";

type Sheet = Parameters<typeof paintPage>[1];
const SHEET: Sheet = { w: PAGE.w, h: PAD.top + PAGE.h + PAD.bottom, top: PAD.top }, LIST: Sheet = { w: REGISTER.w, h: REGISTER.h, top: 0 };
export type Pages = ReturnType<typeof createPages>;

/** `model`: Modell eines Gegenstands, sobald es geladen ist. `onPaper`: Ein Papier ist fertig, das Bild ist zu erneuern. */
export function createPages(model: (item: string) => Object3D | undefined, onPaper: () => void) {
  const made = new Map<string, Page>();
  const make = (key: string, el: HTMLElement, paint: () => ReturnType<typeof paintPage>, sheet: Sheet): Page => {
    const page: Page = { ...paint(), paper: BLANK.paper, written: 2, dispose() { for (const t of [page.ink, page.clock, ...(page.paper === BLANK.paper ? [] : [page.paper])]) t.dispose(); } };
    paperOf(el.querySelector(".recipe-paper")!, key, sheet).then((paper) => { if ([...made.values()].includes(page)) { page.paper = paper; onPaper(); } else paper.dispose(); }, (e: unknown) => console.error(`book.paper-failed: Das Papier bleibt glatt: ${String(e)}`));
    return page;
  };
  /** Behält, was gleich geblieben ist, malt den Rest. Das Fenster ist dafür unverzerrt gesetzt. */
  const keep = (name: string, state: string, build: () => Page): Page => {
    const key = `${name} ${state}`, old = made.get(key);
    if (old) return old;
    const page = build();
    made.set(key, page);
    return page;
  };
  return {
    /** Eine aufliegende Seite. Neue Rezepte sind noch nicht geschrieben (`written` 0). */
    page(el: HTMLElement, unit: number, view: BookView): Page {
      const number = Number(el.dataset.page), info = view.pages[number - 1]!, thing = info.recipe && model(info.recipe.result), before = [...made].filter(([k]) => k.startsWith(`seite-${number} `)).at(-1)?.[1];
      const page = keep(`seite-${number}`, `${JSON.stringify(info)} ${thing ? "modell" : ""} ${unit}`, () => make(`seite-${number}`, el, () => paintPage(readPage(el, unit, thing), SHEET), SHEET));
      // Neu gemalt, weil das Modell erst jetzt da ist: Die Feder schreibt weiter, wo sie war.
      if (before && before !== page) page.written = before.written;
      else if (!before && info.recipe && view.fresh.has(info.recipe.id)) page.written = 0;
      return page;
    },
    register(el: HTMLElement, unit: number, view: BookView): Page {
      return keep("register", `${view.first} ${[...view.fresh].join()} ${view.pages.length} ${unit}`, () => make("register", el, () => paintPage(readRegister(el, unit), LIST), LIST));
    },
    /** Gibt frei, was auf keinem Blatt mehr steht. */
    sweep(used: (page: Page) => boolean) { for (const [key, page] of made) if (!used(page)) { page.dispose(); made.delete(key); } },
    get writing() { return [...made.values()].filter((p) => p.written < 1.2); },
  };
}
