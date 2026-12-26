// Die beschriebenen Seiten des Buchs vor der Kamera: abgelesen von der Doppelseite, gemalt, und nach dem Zuklappen wieder frei. Eine
// Seite bleibt dasselbe Blatt, solange sie im Buch liegt. Ändert sich ihr Text, wechselt nur die Tinte.
import type { Object3D } from "three/webgpu";
import type { BookView } from "@engine/render/RecipeBook/bookControl.ts";
import { PAGE } from "@engine/render/RecipeBook/layout.ts";
import { PAD } from "./bend.ts";
import { paintPage, paperOf, type PageInk } from "./ink/paint.ts";
import { CRAFT_FROM, readPage, readRegister } from "./ink/read.ts";
import { BLANK, type Page } from "./pageMaterial.ts";
import { REGISTER } from "./view.ts";

type Sheet = Parameters<typeof paintPage>[1];
const SHEET: Sheet = { w: PAGE.w, h: PAD.top + PAGE.h + PAD.bottom, top: PAD.top }, LIST: Sheet = { w: REGISTER.w, h: REGISTER.h, top: 0 };
/** Ab hier ist die letzte Tinte trocken. */
const DRY = 1.2;
type Kept = { page: Page; /** Was darauf steht. Ist es gleich geblieben, wird nichts neu gemalt. */ state: string; /** Zuletzt gezeigtes Herstellen */ times: number; ticked: boolean };
export type Pages = ReturnType<typeof createPages>;

/** `model`: Modell eines Gegenstands, sobald es geladen ist. `onPaper`: Ein Papier ist fertig, das Bild ist zu erneuern. */
export function createPages(model: (item: string) => Object3D | undefined, onPaper: () => void) {
  const made = new Map<string, Kept>();
  const free = (list: readonly Page["ink"][], none: readonly Page["ink"][]) => { for (const t of list) if (!none.includes(t)) t.dispose(); };
  const forget = (page: Page) => { free([page.before], [BLANK.before]); page.before = BLANK.before; };
  const make = (key: string, el: HTMLElement, sheet: Sheet, ink: PageInk): Page => {
    const page: Page = { ...ink, paper: BLANK.paper, before: BLANK.before, written: 2, dispose() { forget(page); free([page.ink, page.clock, page.paper], [BLANK.paper]); } };
    paperOf(el.querySelector(".recipe-paper")!, key, sheet).then((paper) => { if (made.get(key)?.page === page) { page.paper = paper; onPaper(); } else paper.dispose(); }, (e: unknown) => console.error(`book.paper-failed: Das Papier bleibt glatt: ${String(e)}`));
    return page;
  };
  /** Legt neue Tinte auf ein vorhandenes Blatt. `over`: Die Feder schreibt sie über die alte, sonst steht sie gleich da. */
  const rewrite = (page: Page, { ink, clock }: PageInk, over: boolean) => {
    forget(page);
    if (over) { page.before = page.ink; page.written = CRAFT_FROM; } else page.ink.dispose();
    page.clock.dispose();
    Object.assign(page, { ink, clock });
  };
  /** Was der letzte Druck auf „Herstellen“ mit diesem Rezept zu tun hat */
  const craftOf = (recipe: string | undefined, last: BookView["crafted"], old: Kept | undefined) => {
    const times = last && last.recipe === recipe ? last.times : 0;
    return { times, crafted: old !== undefined && times > 0 && times !== old.times, ticked: times > 0 || (old?.ticked ?? false) };
  };
  return {
    /** Eine aufliegende Seite. Neue Rezepte sind noch nicht geschrieben (`written` 0). `crafted`: Hier ist gerade etwas entstanden. */
    page(el: HTMLElement, unit: number, { pages, crafted: last, fresh }: BookView): { page: Page; crafted: boolean } {
      const number = Number(el.dataset.page), key = `seite-${number}`, info = pages[number - 1]!, { recipe } = info, thing = recipe && model(recipe.result), old = made.get(key);
      const { times, crafted, ticked } = craftOf(recipe?.id, last, old), state = `${JSON.stringify(info)} ${thing ? "modell" : ""} ${ticked} ${unit}`;
      const paint = () => paintPage(readPage(el, unit, thing, { ticked, crafting: crafted }), SHEET);
      if (old) {
        if (old.state !== state || crafted) rewrite(old.page, paint(), crafted);
        Object.assign(old, { state, ticked, times });
        return { page: old.page, crafted };
      }
      const page = make(key, el, SHEET, paint());
      made.set(key, { page, state, times, ticked });
      if (recipe && fresh.has(recipe.id)) page.written = 0;
      return { page, crafted };
    },
    register(el: HTMLElement, unit: number, view: BookView): Page {
      const key = "register", state = `${view.first} ${[...view.fresh].join()} ${view.pages.length} ${unit}`, old = made.get(key);
      if (old?.state === state) return old.page;
      const ink = paintPage(readRegister(el, unit), LIST);
      if (old) { rewrite(old.page, ink, false); old.state = state; return old.page; }
      const page = make(key, el, LIST, ink);
      made.set(key, { page, state, times: 0, ticked: false });
      return page;
    },
    /** Gibt frei, was auf keinem Blatt mehr steht. */
    sweep(used: (page: Page) => boolean) { for (const [key, { page }] of made) if (!used(page)) { made.delete(key); page.dispose(); } },
    /** Seiten, auf denen die Feder noch geht. Was sie ganz überschrieben hat, ist danach vergessen. */
    writing() { return [...made.values()].flatMap(({ page }) => { if (page.written < DRY) return [page]; forget(page); return []; }); },
  };
}
