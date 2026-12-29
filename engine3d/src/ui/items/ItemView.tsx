// „Ansehen“ im Inventar: Der Satz aus item.json kommt wie immer aus dem Kern, dazu steht der Gegenstand groß im Bild und lässt
// sich drehen. Der Satz steht auf dem Schild und bleibt dort, bis man schließt.
import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { playArea } from "../../app/playArea.ts";
import type { Game } from "../../app/startGame.ts";
import { studioOf } from "./studio.ts";
import "./itemView.css";

type Shown = { item: string; name: string; text: string };
/** Ziehen über die halbe Höhe der Fläche dreht einmal halb herum. */
const perPixel = () => (2 * Math.PI) / playArea.now.height;
const STEP = Math.PI / 12;
const KEYS: Record<string, [yaw: number, pitch: number]> = { ArrowLeft: [-STEP, 0], ArrowRight: [STEP, 0], ArrowUp: [0, -STEP], ArrowDown: [0, STEP] };

export function ItemView({ game }: { game: Game }) {
  const { host } = game.ctx, { runtime } = host, [shown, setShown] = useState<Shown>(), box = useRef<HTMLDialogElement>(null);
  const drag = useRef<{ x: number; y: number; at: number; speed: number } | undefined>(undefined);
  const close = useCallback(() => setShown(undefined), []);

  useEffect(() => host.onCommand((command, result) => {
    if (command.type !== "inspect" || !result.ok) return;
    const studio = studioOf(game), slot = studio.slotOf(command.item), entry = runtime.content.items.get(command.item), text = runtime.state.speech?.text;
    if (slot === undefined || !entry || text === undefined) return;
    studio.closeUp.open(slot);
    setShown({ item: command.item, name: entry.def.name, text });
  }), [game, host, runtime]);
  useEffect(() => { const offs = (["roomEntered", "gameEnded", "dialogOpened", "cutsceneStarted", "bookOpened", "boardOpened", "timingOpened"] as const).map((type) => runtime.events.on(type, close)); return () => offs.forEach((off) => off()); }, [runtime, close]);

  useEffect(() => {
    if (!shown) return;
    const dialog = box.current!, byKey = document.activeElement?.matches(":focus-visible") ?? false;
    dialog.showModal();
    return () => {
      dialog.close();
      studioOf(game).closeUp.close();
      // Wer schließt, hat gelesen. Der Satz käme sonst noch einmal als Blase.
      if (runtime.state.speech?.text === shown.text) runtime.dispatch({ type: "skip" });
      if (byKey) document.querySelector<HTMLElement>(`[data-goal-item="${CSS.escape(shown.item)}"]`)?.focus();
    };
  }, [shown, game, runtime]);

  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, at: e.timeStamp, speed: 0 };
    studioOf(game).closeUp.grab();
  };
  const onMove = (e: PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const yaw = (e.clientX - d.x) * perPixel(), sec = Math.max(0.004, (e.timeStamp - d.at) / 1000);
    studioOf(game).closeUp.turn(yaw, (e.clientY - d.y) * perPixel());
    drag.current = { x: e.clientX, y: e.clientY, at: e.timeStamp, speed: d.speed * 0.6 + (yaw / sec) * 0.4 };
  };
  const onUp = (e: PointerEvent) => {
    const d = drag.current;
    drag.current = undefined;
    // Wer vor dem Loslassen innehält, will keinen Schwung.
    if (d) studioOf(game).closeUp.release(e.timeStamp - d.at > 60 ? 0 : d.speed);
  };
  const onKey = (e: KeyboardEvent) => {
    const by = KEYS[e.key];
    if (!by) return;
    e.preventDefault();
    studioOf(game).closeUp.turn(...by);
  };
  return (
    <dialog ref={box} className="item-view" data-testid="item-view" aria-labelledby="item-view-name" onClose={close} onKeyDown={onKey} onContextMenu={(e) => { e.preventDefault(); close(); }} onWheel={(e) => studioOf(game).closeUp.zoom(Math.exp(-e.deltaY / 700))}>
      {shown && (
        <>
          <div className="item-view__stage" data-testid="item-view-stage" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} />
          <div className="item-view__sign">
            <h2 id="item-view-name">{shown.name}</h2>
            <p data-testid="item-view-text">{shown.text}</p>
            <small>Ziehen oder Pfeiltasten drehen, das Mausrad holt näher.</small>
            <button type="button" className="brass-button" autoFocus onClick={close}>Weglegen</button>
          </div>
        </>
      )}
    </dialog>
  );
}
