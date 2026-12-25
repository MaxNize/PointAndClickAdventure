// Das Bild mit allem, was die Maus darin tut: drehen, zoomen, hinschicken. Darunter die festen Blicke.
import { useRef, type PointerEvent, type RefObject } from "react";
import { clamp, PITCH, wrap, type View } from "./address.ts";
import type { Show } from "./show.ts";
import type { Loading } from "./useShow.ts";

type Props = { frame: RefObject<HTMLDivElement | null>; view: View; show: Show | undefined; loading: Loading; error: string | undefined; change(part: Partial<View>): void; onSave(): void; onNote(text: string): void };
const VIEWS = [["vorn", "Vorn", { turn: 0, zoom: 0 }], ["seite", "Seite", { turn: 90, zoom: 0 }], ["hinten", "Hinten", { turn: 180, zoom: 0 }], ["gesicht", "Gesicht", { turn: 0, zoom: 1 }]] as const;
/** Fester Blick auf die Figur, die Kamera steht dabei vorn */
export const viewPart = (name: string): Partial<View> | undefined => { const v = VIEWS.find(([id]) => id === name); return v && { ...v[2], pitch: 6, circle: 0, spin: false }; };
/** Grad je Bildpunkt */
const TURN = 0.45, TILT = 0.25;
const MOVED = 5;

/** `moved`: Weg seit dem Drücken, darunter war es ein Klick */
type Drag = { x: number; y: number; moved: number };

function useDrag({ view, show, change, onNote }: Props) {
  const drag = useRef<Drag>(undefined);
  return {
    onPointerDown(e: PointerEvent) { if (e.button === 0) { drag.current = { x: e.clientX, y: e.clientY, moved: 0 }; e.currentTarget.setPointerCapture(e.pointerId); } },
    onPointerMove(e: PointerEvent) {
      const d = drag.current;
      if (!d) return;
      const [dx, dy] = [e.clientX - d.x, e.clientY - d.y], moved = d.moved + Math.abs(dx) + Math.abs(dy);
      drag.current = { x: e.clientX, y: e.clientY, moved };
      if (moved < MOVED) return;
      change({ pitch: clamp(view.pitch + dy * TILT, PITCH.min, PITCH.max), ...(view.orbit ? { circle: wrap(view.circle - dx * TURN) } : { turn: wrap((show?.hero.turn ?? view.turn) + dx * TURN), spin: false }) });
    },
    onPointerUp(e: PointerEvent) {
      const d = drag.current;
      drag.current = undefined;
      if (d && d.moved < MOVED && view.walk && show && !show.walkTo(e.clientX, e.clientY)) onNote("Dorthin kann die Figur nicht gehen. Versuch eine freie Stelle am Boden.");
    },
  };
}

export function Stage(props: Props) {
  const { frame, view, show, loading, error, change, onSave } = props, drag = useDrag(props);
  const spin = () => change(view.spin ? { spin: false, turn: wrap(show?.hero.turn ?? view.turn) } : { spin: true });
  return (
    <main className="stage">
      <div className={`picture${view.walk ? " walk" : ""}`} ref={frame} {...drag} onWheel={(e) => change({ zoom: clamp(view.zoom - e.deltaY * 0.0012, -1, 1) })} data-testid="bild" />
      <div className="views">
        {VIEWS.map(([id, name]) => <button type="button" key={id} onClick={() => change(viewPart(id)!)} data-view={id}>{name}</button>)}
        <button type="button" aria-pressed={view.spin} onClick={spin} data-testid="drehteller">Drehteller</button>
        <button type="button" aria-pressed={view.orbit} onClick={() => change({ orbit: !view.orbit })} title="Ziehen bewegt dann die Kamera um die Figur, das Licht auf ihr bleibt stehen">Kamera kreist</button>
        <span className="gap" />
        <button type="button" className="main" disabled={!show} onClick={onSave} data-testid="speichern">Bild speichern</button>
      </div>
      {(loading || error) && <div className="curtain" role="status">{error ? <><strong>Das hat nicht geklappt</strong><p>{error}</p><button type="button" onClick={() => location.reload()}>Seite neu laden</button></> : <><strong>{loading!.text}</strong><progress value={loading!.share} /></>}</div>}
    </main>
  );
}
