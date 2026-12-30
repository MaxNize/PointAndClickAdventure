// Oberfläche über der 3D-Szene: Menü, Inventar, Sprechblase, Dialog und Ende. Die Szene selbst zeichnet nicht React.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useSyncExternalStore, type ComponentType, type PointerEvent } from "react";
import { ContextMenu } from "@engine/render/ContextMenu/index.ts";
import { DialogChoices } from "@engine/render/DialogChoices/index.ts";
import { Epilog } from "@engine/render/Epilog/index.ts";
import { ReadingBook } from "@engine/render/ReadingBook/index.ts";
import { RecipeBook } from "@engine/render/RecipeBook/index.ts";
import { Timing } from "@engine/render/Timing/index.ts";
import { BOOK } from "./app/afterBook.ts";
import { Captions } from "./features/sound/captions/Captions.tsx";
import type { Autosave } from "./app/saving/autosave.ts";
import type { HandOver } from "./app/saving/handOver.ts";
import type { Shelf } from "./app/saving/shelf.ts";
import type { Game } from "./app/startGame.ts";
import { bindHold } from "./input/bindHold.ts";
import { bindBookFocus } from "./input/bookFocus.ts";
import { bindInput } from "./input/bindInput.ts";
import { DoorNotice } from "./ui/DoorNotice.tsx";
import { createDismissed } from "./input/dismissed.ts";
import { sequenceHold } from "./input/sequence.ts";
import type { SpeechScene } from "./ui/bindSpeech3D.ts";
import { EndCard3D } from "./ui/EndCard3D.tsx";
import { GraphicsMenu } from "./ui/grafik/GraphicsMenu.tsx";
import { Help } from "./ui/help/Help.tsx";
import { createHover } from "./ui/hover/hover.ts";
import { HoverLayer } from "./ui/hover/HoverLayer.tsx";
import { TargetList } from "./ui/hover/TargetList.tsx";
import { ItemActions3D } from "./ui/ItemActions3D.tsx";
import { Board3D } from "./ui/Board3D.tsx";
import { boardSpots } from "./ui/boardSpots.ts";
import { bookStageOf } from "./ui/book/stage.ts";
import { ItemView } from "./ui/items/ItemView.tsx";
import { studioOf } from "./ui/items/studio.ts";
import { PerformanceMeter } from "./ui/leistung/PerformanceMeter.tsx";
import { MenuFrame } from "./ui/MenuFrame.tsx";
import { PauseButton, PauseMenu } from "./ui/pause/PauseMenu.tsx";
import { headsBeside, inPicture, isCloseUp } from "./ui/bubbleRoom.ts";
import { SavedSign } from "./ui/saving/SavedSign.tsx";
import { SpeechBubble3D } from "./ui/SpeechBubble3D.tsx";
import { Toolbar } from "./ui/toolbar/Toolbar.tsx";
import { useContextMenu3D } from "./ui/useContextMenu3D.ts";
import { useKeys } from "./ui/useKeys.ts";
import { drawnIn, lagOf } from "./world/timingStamp.ts";

type Props = { game: Game; canvas: HTMLCanvasElement; showUi: boolean; /** Titel ist offen, das Kapitel darf beginnen */ entered: Promise<void>; /** Hat das Spiel Zeichnungen, mit denen man vergleichen kann? */ drawings: boolean; note?: string | undefined; /** Sichert das Spiel, sobald es begonnen hat */ autosave?: Autosave | undefined; /** Führt am Ende ins nächste Kapitel */ handOver?: HandOver | undefined; /** Stände laden und speichern */ shelf?: Shelf | undefined; /** Schriftzug des Spiels für das Pausenmenü */ Word?: ComponentType<{ text: string }> | undefined; /** Beginnt von vorn */ fresh(): void };

/** Den Namen zeigt schon das Schildchen am Fach, der Hinweis des Browsers käme ein zweites Mal. */
const noTooltip = (e: PointerEvent) => (e.target as Element).closest(".inventory__entry[title]")?.removeAttribute("title");

export function App3D({ game, canvas, showUi, entered, drawings, note, autosave, handOver, shelf, Word, fresh }: Props) {
  const { ctx, transit, actors, player } = game, { host } = ctx, { runtime } = host;
  // Mit der Wahl auf dem Titel wechselt der Inhalt des Kerns, die Oberfläche hängt da schon.
  useSyncExternalStore(player.subscribe, () => player.value);
  const main = useRef<HTMLElement>(null), room = useRef<HTMLDivElement>(null);
  const hurry = useCallback(() => transit.hurry(), [transit]);
  const hover = useMemo(() => createHover(game, canvas), [game, canvas]), { pickAt } = hover;
  const menu = useContextMenu3D(host, pickAt, hurry);
  useEffect(() => hover.setMenu(menu.menu?.target), [hover, menu.menu]);
  const held = useSyncExternalStore(host.onHeld, () => host.held);
  const dismissed = useMemo(() => createDismissed(), []);
  const speech = useMemo<SpeechScene>(() => ({
    headAt: (actor) => { const head = actors.headOf(actor), at = head && game.toScreen(head); return at && (inPicture(at) || !isCloseUp(runtime.state.timing)) ? at : undefined; },
    headsBeside: (actor) => headsBeside(ctx, actors, actor).flatMap((head) => game.toScreen(head) ?? []),
    textColorOf: actors.textColorOf,
    onFrame: game.onFrame,
    dismissed,
  }), [game, ctx, actors, runtime, dismissed]);

  useLayoutEffect(() => { room.current?.replaceChildren(canvas); }, [canvas]);
  useEffect(() => bindHold(sequenceHold(ctx, dismissed)), [ctx, dismissed]);
  useEffect(() => bindBookFocus(host), [host]);
  useEffect(() => bindInput(canvas, host, pickAt, hurry), [canvas, host, pickAt, hurry]);
  useEffect(() => {
    let shown = 0;
    return game.onFrame(() => { if (ctx.view.letterbox !== shown) main.current?.style.setProperty("--letterbox", String((shown = ctx.view.letterbox))); });
  }, [game, ctx]);
  // Die Schicht zum Ansehen gehört von Anfang an in die Bildkette. Geladen und übersetzt wird erst, wenn der Titel ruht (items/calm.ts).
  useEffect(() => { if (showUi) studioOf(game); }, [game, showUi]);
  // Erst wenn alle Zuhörer hängen, sonst ginge der erste Satz verloren.
  const begun = useRef(false);
  useEffect(() => { void entered.then(() => { begun.current = true; game.begin(); autosave?.arm(); }); }, [game, entered, autosave]);
  const started = useCallback(() => begun.current, []);
  // Ein Klick zählt um die Verzögerung des Bildes früher. Zeigt der Raum das Zeitspiel selbst, bleibt die schlichte Ansicht weg.
  const afterClick = useCallback((stamp: number) => game.pace.after(stamp, lagOf(ctx.stage.active, runtime.state.timing?.timing ?? "")), [game, ctx, runtime]);
  const drawnInRoom = useCallback((timing: string) => drawnIn(ctx.stage.active, timing), [ctx]);
  useKeys(host, started, hurry);
  const bookReady = useCallback(() => begun.current && !host.held, [host]), holdForBook = useCallback(() => host.hold(BOOK), [host]);
  const spots = useMemo(() => boardSpots(game), [game]);
  const bookStage = useMemo(() => (showUi ? bookStageOf(game) : undefined), [game, showUi]);

  return (
    <main ref={main} className="game3d" data-testid="game" onPointerOver={noTooltip}>
      <div ref={room} className="room" onContextMenu={menu.open} />
      {showUi && (
        <>
          {menu.menu && <MenuFrame><ContextMenu menu={menu.menu} onSelect={menu.select} onClose={menu.close} /></MenuFrame>}
          <ItemActions3D host={host} pickAt={pickAt} canvas={canvas} onHeldClick={hurry} onHand={hover.setHand} />
          <RecipeBook runtime={runtime} ready={bookReady} hold={holdForBook} stage={bookStage} />
          {/* Wie die Antworten erst nach der Fahrt durch die Tür */}
          {!held && <ReadingBook runtime={runtime} />}
          {!held && <Board3D runtime={runtime} spots={spots} />}
          {!held && <Epilog runtime={runtime} />}
          {!(held && host.heldBy("transit")) && <Timing runtime={runtime} after={afterClick} drawn={drawnInRoom} />}
          <Captions game={game} />
          <SpeechBubble3D host={host} scene={speech} />
          <HoverLayer hover={hover} content={runtime.content} />
          {!held && <DialogChoices runtime={runtime} />}
          <ItemView game={game} />
          <TargetList game={game} hover={hover} />
          <Toolbar game={game} drawings={drawings} started={started}><PauseButton host={host} autosave={autosave} started={started} /></Toolbar>
          <PauseMenu host={host} shelf={shelf} autosave={autosave} started={started} Word={Word} />
          <Help host={host} drawings={drawings} note={note} started={started} />
          <PerformanceMeter game={game} />
          <GraphicsMenu game={game} />
          <DoorNotice game={game} />
          {autosave && <SavedSign autosave={autosave} runtime={runtime} />}
          <EndCard3D runtime={runtime} fresh={fresh} handOver={handOver} />
        </>
      )}
    </main>
  );
}
