// Das Rezeptbuch vor der Kamera (FA-G-03): schlägt auf, blättert und klappt zu. Die Doppelseite im Browser liegt unsichtbar darüber und
// trägt weiter Knöpfe, Fokus und Vorlesetext. Kann die Grafik nicht, bleibt die Doppelseite, wie sie ist. Die Zeit kommt aus den
// Bildern und nie aus der Uhr des Spiels, denn die steht bei offenem Buch.
import type { Object3D } from "three/webgpu";
import built from "virtual:built-assets";
import type { BookStage } from "@engine/render/RecipeBook/index.ts";
import { IMPATIENT_MS, type BookView } from "@engine/render/RecipeBook/bookControl.ts";
import { BOOK } from "../../app/afterBook.ts";
import { resultModels } from "../../app/gameModels.ts";
import { calmMotion } from "../../app/motion.ts";
import { playArea } from "../../app/playArea.ts";
import type { Game } from "../../app/startGame.ts";
import { loadGlb } from "../../world/assets.ts";
import { hideRoomParts } from "../items/turntable.ts";
import { fitButtons, measured, unitOf } from "./fit.ts";
import { createBookSounds, craftCues, CUES } from "./sounds.ts";
import { calmTurns, warmBook } from "./warm.ts";
import { AGAIN, CALM, CLOSE, CLOSED, closing, curlAt, FIRST, INK, OPEN, opening, type Stand } from "./motion.ts";
import { BOOK_ASSET, originOf, type Origin } from "./origin.ts";
import { sketch } from "./ink/vessel.ts";
import { createPages, type Pages } from "./pages.ts";
import { createPicture, type BookScene } from "./scene.ts";
import { createSpread, type Spread } from "./spread.ts";

/** Darunter rollt die Doppelseite, dann passt das Buch nicht darüber. */
const SMALLEST = 640;
/** Ein langes Bild darf keine Bewegung überspringen. */
const LONGEST = 1 / 20;

type Ready = { scene: BookScene; pages: Pages; spread: Spread };
type Run = { kind: "auf" | "zu" | "still"; t: number; first: boolean; from: Stand };

function createBookStage(game: Game): BookStage {
  const { ctx } = game, results = resultModels(ctx.host.runtime.content), turn = calmTurns(game), models = new Map<string, Object3D | undefined>();
  const sounds = createBookSounds();
  let ready: Ready | undefined, /** Das offene Fenster, auch wenn es gerade die Doppelseite zeigt */ asked: { dialog: HTMLElement; view: BookView } | undefined, dialog: HTMLElement | undefined, view: BookView | undefined, run: Run | undefined, stand: Stand = CLOSED, origin: Origin | undefined;
  let release: (() => void) | undefined, ink = 0, dirty = false, known = false;

  /** Modell des Ergebnisses. Kommt es erst später, wird die Seite dann neu gemalt. */
  const model = (item: string) => {
    if (!models.has(item) && built.includes(item)) {
      models.set(item, undefined);
      loadGlb(`/${item}.glb`).then(({ root }) => { hideRoomParts(root); models.set(item, root); if (dialog && view) lay(); else return sketch(root, turn); }, (e: unknown) => console.error(`book.model-failed: ${item} bleibt der gezeichnete Kolben: ${String(e)}`));
    }
    return models.get(item);
  };
  const prepare = async () => {
    const picture = createPicture();
    ctx.pipeline.addOverlay(picture.overlay, { graded: false });
    sounds.ready();
    for (const item of results) model(item);
    const scene = await warmBook(game, picture, turn);
    ready = { scene, pages: createPages(model, () => { dirty = true; }), spread: createSpread(scene.body) };
  };
  // Ohne Rezepte gibt es kein Buch, dann kostet es auch nichts.
  if (results.length && built.includes(BOOK_ASSET)) prepare().catch((e: unknown) => console.error(`book.stage-failed: Das Rezeptbuch bleibt die gezeichnete Doppelseite: ${String(e)}`));

  const size = () => { const { width, height } = playArea.now; return { width, height }; };
  const wide = () => (view?.pages.length ?? 0) > 2;
  /** Liest die Doppelseite ab, malt sie und legt die Knöpfe darüber. */
  const lay = () => {
    const { pages, spread, scene } = ready!, d = dialog!, v = view!, unit = unitOf(d);
    let made = false;
    const [left, right, list] = measured(d, () => {
      const [a, b] = [...d.querySelectorAll<HTMLElement>(".recipe-page")] as [HTMLElement, HTMLElement], nav = d.querySelector<HTMLElement>(".recipe-register");
      const l = pages.page(a, unit, v), r = pages.page(b, unit, v);
      made = l.crafted || r.crafted;
      return [l.page, r.page, nav && pages.register(nav, unit, v)] as const;
    });
    if (spread.show(v.first, left, right, list ?? undefined, run?.kind !== "still" || calmMotion())) sounds.start("blatt", CUES.turn);
    // Wer herstellt, während noch geschrieben wird, will das Neue sehen. Die Feder von vorhin schweigt.
    if (made) { sounds.stop("feder"); sounds.start("trank", calmMotion() ? CUES.done : craftCues(v.pages.find(({ recipe }) => recipe?.id === v.crafted!.recipe)!.recipe!.ingredients.length)); }
    pages.sweep((page) => spread.has(page));
    fitButtons(d, scene.camera, size(), wide());
    dirty = true;
  };
  const settle = () => { run = { kind: "still", t: 0, first: false, from: OPEN }; stand = OPEN; known = true; if (dialog) delete dialog.dataset.moving; dirty = true; };
  const finish = () => {
    origin?.show(); release?.(); release = undefined;
    run = undefined; stand = CLOSED; origin = undefined;
    ready!.spread.clear(); ready!.pages.sweep(() => false); ready!.scene.rest();
  };
  const start = () => {
    sounds.stop();
    // Bis das Buch wieder ganz weg ist, steht die Uhr. Die Doppelseite gibt sie schon frei, wenn es erst zu klappen beginnt.
    release ??= ctx.host.hold(BOOK);
    origin?.show();
    origin = originOf(ctx.scene, ctx.camera, ready!.scene.camera);
    run = { kind: "auf", t: 0, first: !known, from: CLOSED };
    ink = known ? -INK.soon : -INK.delay;
    dialog!.dataset.stage = ""; dialog!.dataset.moving = "";
    if (calmMotion() || known) sounds.start("buch", CUES.again); else sounds.start("buch", CUES.first);
  };
  const advance = ({ kind, t, first, from }: Run) => {
    const still = calmMotion(), part = Math.min(1, t / CALM), ends = still ? CALM : kind === "zu" ? CLOSE : first ? FIRST : AGAIN;
    if (kind === "auf") stand = still ? { ...OPEN, shown: part } : opening(t, first);
    if (kind === "zu") stand = still ? { ...from, shown: from.shown * (1 - part) } : closing(t, from);
    if (t >= ends) ({ auf: settle, zu: finish, still() {} })[kind]();
  };
  /** Die Feder läuft weiter, wenn das Buch schon liegt. */
  const write = (dt: number) => {
    const list = ready!.pages.writing(), before = ink;
    ink += dt;
    if (before <= 0 && ink > 0 && list.length && !calmMotion()) sounds.start("feder", CUES.write);
    for (const [i, page] of list.entries()) page.written = calmMotion() ? 2 : Math.max(0, page.written + (ink > i * 0.25 ? (dt * INK.pace) / INK.long : 0));
    if (dialog) dialog.toggleAttribute("data-writing", list.length > 0);
    return list.length > 0;
  };

  /** Das Fenster meldet seine Größe vor der Grafik. Erst wenn deren Bild steht, liegen die Knöpfe richtig. */
  const refit = (scene: BookScene) => {
    if (!scene.fit(...game.output())) return;
    if (dialog) fitButtons(dialog, scene.camera, size(), wide());
    dirty = true;
  };
  const frame = ({ scene, spread }: Ready, { kind }: Run, step: number) => {
    refit(scene);
    const writing = write(step), turning = spread.frame(step, dialog), moving = kind !== "still";
    if (moving) spread.loose(stand.leaves, curlAt);
    // Das Buch im Raum ist weg, sobald dieses ganz da ist, und kommt wieder, bevor es verblasst.
    if (stand.shown >= 1) origin?.hide(); else if (kind === "zu") origin?.show();
    scene.shown.value = stand.shown; scene.dim.value = Math.min(stand.near, stand.shown);
    if (![moving, writing, turning, dirty].includes(true)) return;
    scene.place(origin!.at(), stand, wide());
    scene.body.update(stand, moving || turning || dirty);
    scene.body.ink(stand.open);
    scene.draw();
    dirty = false;
  };
  game.onFrame(({ dt }) => {
    if (!run || !ready) return;
    const step = Math.min(dt, LONGEST);
    run.t += step;
    advance(run);
    sounds.update(step);
    if (run) frame(ready, run, step); // `advance` kann das Buch gerade geschlossen haben
  });
  /** Alle Tinte trocken, kein Blatt mehr in der Luft */
  const hasten = (pages: Pages, spread: Spread) => { for (const page of pages.writing()) page.written = 2; spread.finish(); };
  /** Das Fenster ist zu klein geworden: Die Doppelseite übernimmt sofort. */
  const yieldTo = (d: HTMLElement) => {
    for (const el of d.querySelectorAll<HTMLElement>("[data-placed]")) { el.style.transform = ""; delete el.dataset.placed; }
    for (const name of ["stage", "moving", "writing"]) delete d.dataset[name];
    dialog = undefined;
    finish();
  };
  const show = (next: HTMLElement, now: BookView) => {
    // Passt das Fenster nach einer Änderung wieder, liegt das Buch gleich aufgeschlagen da. Es war ja offen.
    const back = asked !== undefined && !dialog;
    asked = { dialog: next, view: now };
    const fits = ready !== undefined && now.span === 2 && playArea.now.height >= SMALLEST;
    if (!fits) { if (dialog) yieldTo(next); return; }
    dialog = next; view = now;
    if (!run || run.kind === "zu") { start(); if (back) { sounds.stop(); settle(); } }
    lay();
  };
  playArea.subscribe(() => { if (asked) show(asked.dialog, asked.view); });

  return {
    show,
    hide() {
      asked = undefined;
      if (!dialog) return;
      dialog = undefined;
      // Auch wer es beim ersten Mal gleich wieder schließt, hat es gesehen. Im StrictMode kommt `hide` vor dem ersten Bild, das zählt nicht.
      known ||= run !== undefined && run.t > 0;
      ready!.spread.finish();
      sounds.stop(); sounds.start("buch", CUES.shut);
      run = { kind: "zu", t: 0, first: false, from: stand };
      origin?.show();
      origin = originOf(ctx.scene, ctx.camera, ready!.scene.camera);
      if (stand.shown >= 1) origin.hide();
    },
    skip() {
      if (!dialog || !ready || !run) return false;
      const opens = run.kind === "auf", { pages, spread } = ready, moving = opens || pages.writing().length > 0;
      // Kam das Buch von selbst, gilt der erste Klick oft noch dem Gespräch davor. Er soll das Aufschlagen nicht verschlucken.
      if (opens && view!.byItself && run.t * 1000 < IMPATIENT_MS) return true;
      hasten(pages, spread);
      if (moving) sounds.stop();
      if (opens) settle();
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
