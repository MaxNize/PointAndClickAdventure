// Das Rezeptbuch vor der Kamera (FA-G-03): schlägt auf, blättert und klappt zu. Die Doppelseite im Browser liegt unsichtbar darüber und
// trägt weiter Knöpfe, Fokus und Vorlesetext. Kann die Grafik nicht, bleibt die Doppelseite, wie sie ist. Die Zeit kommt aus den
// Bildern und nie aus der Uhr des Spiels, denn die steht bei offenem Buch.
import type { Object3D } from "three/webgpu";
import built from "virtual:built-assets";
import type { BookStage } from "@engine/render/RecipeBook/index.ts";
import type { BookView } from "@engine/render/RecipeBook/bookControl.ts";
import { playArea } from "../../app/playArea.ts";
import type { Game } from "../../app/startGame.ts";
import { loadGlb } from "../../world/assets.ts";
import { studioOf } from "../items/studio.ts";
import { fitButtons, measured, unitOf } from "./fit.ts";
import { AGAIN, CALM, CLOSE, CLOSED, closing, curlAt, FIRST, INK, OPEN, opening, type Stand } from "./motion.ts";
import { BOOK_ASSET, originOf, type Origin } from "./origin.ts";
import { createPages, type Pages } from "./pages.ts";
import { createBookScene, type BookScene } from "./scene.ts";
import { createSpread, type Spread } from "./spread.ts";

/** Darunter rollt die Doppelseite, dann passt das Buch nicht darüber. */
const SMALLEST = 640;
/** Ein langes Bild darf keine Bewegung überspringen. */
const LONGEST = 1 / 20;

type Ready = { scene: BookScene; pages: Pages; spread: Spread };
type Run = { kind: "auf" | "zu" | "still"; t: number; first: boolean; from: Stand };

function createBookStage(game: Game): BookStage {
  const { ctx } = game, less = matchMedia("(prefers-reduced-motion: reduce)"), models = new Map<string, Object3D | undefined>();
  let ready: Ready | undefined, dialog: HTMLElement | undefined, view: BookView | undefined, run: Run | undefined, stand: Stand = CLOSED, origin: Origin | undefined;
  let ink = 0, dirty = false, known = false;

  /** Modell des Ergebnisses. Kommt es erst später, wird die Seite dann neu gemalt. */
  const model = (item: string) => {
    if (!models.has(item) && built.includes(item)) {
      models.set(item, undefined);
      loadGlb(`/${item}.glb`).then(({ root }) => { models.set(item, root); if (dialog && view) lay(); }, (e: unknown) => console.error(`book.model-failed: ${item} bleibt der gezeichnete Kolben: ${String(e)}`));
    }
    return models.get(item);
  };
  const prepare = async () => {
    await studioOf(game).ready;
    for (const { def } of ctx.host.runtime.content.recipes.values()) model(def.result);
    const scene = createBookScene(ctx.renderer, await loadGlb(`/${BOOK_ASSET}.glb`));
    scene.body.update(OPEN, true);
    await scene.compile();
    scene.rest();
    ctx.pipeline.addOverlay(scene.overlay, { graded: false });
    ready = { scene, pages: createPages(model, () => { dirty = true; }), spread: createSpread(scene.body) };
  };
  if (built.includes(BOOK_ASSET)) prepare().catch((e: unknown) => console.error(`book.stage-failed: Das Rezeptbuch bleibt die gezeichnete Doppelseite: ${String(e)}`));

  const size = () => { const { width, height } = playArea.now; return { width, height }; };
  const wide = () => (view?.pages.length ?? 0) > 2;
  /** Liest die Doppelseite ab, malt sie und legt die Knöpfe darüber. */
  const lay = () => {
    const { pages, spread, scene } = ready!, d = dialog!, v = view!, unit = unitOf(d);
    const [left, right, list] = measured(d, () => {
      const [a, b] = [...d.querySelectorAll<HTMLElement>(".recipe-page")] as [HTMLElement, HTMLElement], nav = d.querySelector<HTMLElement>(".recipe-register");
      return [pages.page(a, unit, v), pages.page(b, unit, v), nav && pages.register(nav, unit, v)] as const;
    });
    spread.show(v.first, left, right, list ?? undefined, run?.kind !== "still" || less.matches);
    pages.sweep((page) => spread.has(page));
    fitButtons(d, scene.camera, size(), wide());
    dirty = true;
  };
  const settle = () => { run = { kind: "still", t: 0, first: false, from: OPEN }; stand = OPEN; known = true; if (dialog) delete dialog.dataset.moving; dirty = true; };
  const finish = () => {
    origin?.show();
    run = undefined; stand = CLOSED; origin = undefined;
    ready!.spread.clear(); ready!.pages.sweep(() => false); ready!.scene.rest();
  };
  const start = () => {
    origin?.show();
    origin = originOf(ctx.scene, ctx.camera, ready!.scene.camera);
    run = { kind: "auf", t: 0, first: !known, from: CLOSED };
    ink = known ? -INK.soon : -INK.delay;
    dialog!.dataset.stage = ""; dialog!.dataset.moving = "";
  };
  const advance = (r: Run) => {
    if (less.matches) {
      const part = Math.min(1, r.t / CALM);
      if (r.kind === "auf") { stand = { ...OPEN, shown: part }; if (part === 1) settle(); } else if (r.kind === "zu") { stand = { ...r.from, shown: r.from.shown * (1 - part) }; if (part === 1) finish(); }
      return;
    }
    if (r.kind === "auf") { stand = opening(r.t, r.first); if (r.t >= (r.first ? FIRST : AGAIN)) settle(); }
    if (r.kind === "zu") { stand = closing(r.t, r.from); if (r.t >= CLOSE) finish(); }
  };
  /** Die Feder läuft weiter, wenn das Buch schon liegt. */
  const write = (dt: number) => {
    const list = ready!.pages.writing;
    ink += dt;
    for (const [i, page] of list.entries()) page.written = less.matches ? 2 : Math.max(0, page.written + (ink > i * 0.25 ? (dt * 1.2) / INK.long : 0));
    return list.length > 0;
  };

  game.onFrame(({ dt }) => {
    if (!run || !ready) return;
    const { scene, spread } = ready, step = Math.min(dt, LONGEST), [width, height] = game.output();
    run.t += step;
    advance(run);
    if (!run) return;
    const writing = write(step), turning = spread.frame(step, dialog), moving = run.kind !== "still";
    if (moving) spread.loose(stand.leaves, curlAt);
    if (stand.shown >= 1) origin?.hide(); else if (run.kind === "zu" && stand.near < 0.02) origin?.show();
    scene.shown.value = stand.shown; scene.dim.value = Math.min(stand.near, stand.shown);
    if (!moving && !writing && !turning && !dirty) return;
    scene.place(origin!.at, stand.near, stand.open, wide());
    scene.body.update(stand, moving || turning || dirty);
    scene.body.ink(stand.open);
    scene.draw(width, height);
    dirty = false;
  });
  playArea.subscribe(() => { if (dialog && view && ready) lay(); });

  return {
    show(next, now) {
      const fits = ready !== undefined && now.span === 2 && playArea.now.height >= SMALLEST;
      if (!fits) { delete next.dataset.stage; return; }
      dialog = next; view = now;
      if (!run || run.kind === "zu") start();
      lay();
    },
    hide() {
      if (!dialog) return;
      dialog = undefined;
      ready!.spread.finish();
      run = { kind: "zu", t: 0, first: false, from: stand };
      origin?.show();
      origin = originOf(ctx.scene, ctx.camera, ready!.scene.camera);
      if (stand.shown >= 1) origin.hide();
    },
    skip() {
      if (!dialog || !ready) return false;
      const moving = run?.kind === "auf" || ready.pages.writing.length > 0;
      for (const page of ready.pages.writing) page.written = 2;
      ready.spread.finish();
      if (run?.kind === "auf") settle();
      dirty = true;
      return moving;
    },
  };
}

const stages = new WeakMap<Game, BookStage>();
/** Eine Bühne je Spiel, auch wenn React Bauteile doppelt einhängt */
export function bookStageOf(game: Game): BookStage {
  const stage = stages.get(game) ?? createBookStage(game);
  stages.set(game, stage);
  return stage;
}
