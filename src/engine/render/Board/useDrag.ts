// Ziehen am Brett mit Maus, Stift oder Finger (FA-E-68). Unter 7 Bildpunkten Weg bleibt es ein Klick. Wo losgelassen wird, sagt das
// Dokument selbst: `data-place` ist ein Platz, `data-tray` die Ablage.
import { useMemo, useRef, type PointerEvent } from "react";

const CLICK_PX = 7;
type Drag = { piece: string; id: number; x: number; y: number; moving: boolean; over?: Element | undefined };
type Use = { /** Ein Stück löst sich */ grab(piece: string): void; /** `null`: Ablage, `undefined`: neben allem */ drop(piece: string, onto: string | null | undefined): void };

export type DragHandlers = Record<"onPointerDown" | "onPointerMove" | "onPointerUp" | "onPointerCancel", (e: PointerEvent<HTMLElement>) => void>;
export type Dragging = {
  handlers(piece: string): DragHandlers;
  /** Kommt dieser Klick vom Loslassen? Dann zählt er nicht. */
  isTail(): boolean;
  /** Ein neuer Druck: Sein Klick zählt wieder. Eine Uhr allein genügte nicht, unter Last käme sie nach dem nächsten Klick. */
  press(): void;
};

const under = ({ clientX, clientY }: PointerEvent) => document.elementFromPoint(clientX, clientY)?.closest<HTMLElement>("[data-place], [data-tray]") ?? undefined;
const mark = (drag: Drag, over: Element | undefined) => {
  if (over === drag.over) return;
  drag.over?.removeAttribute("data-over");
  over?.setAttribute("data-over", "");
  drag.over = over;
};

export function useDrag(use: Use): Dragging {
  const drag = useRef<Drag>(undefined), tail = useRef(false), now = useRef(use);
  now.current = use;
  return useMemo(() => {
    /** Rückgabe: der Zug, falls er schon einer war */
    const end = (e: PointerEvent<HTMLElement>) => {
      const was = drag.current;
      if (was?.id !== e.pointerId) return undefined;
      mark(was, undefined);
      drag.current = undefined;
      e.currentTarget.removeAttribute("data-drag");
      e.currentTarget.style.translate = "";
      return was.moving ? was : undefined;
    };
    const onPointerMove = (e: PointerEvent<HTMLElement>) => {
      const d = drag.current;
      if (d?.id !== e.pointerId) return;
      const dx = e.clientX - d.x, dy = e.clientY - d.y;
      if (!d.moving) {
        if (Math.hypot(dx, dy) < CLICK_PX) return;
        d.moving = true;
        e.currentTarget.setAttribute("data-drag", "");
        now.current.grab(d.piece);
      }
      e.currentTarget.style.translate = `${dx}px ${dy}px`;
      mark(d, under(e));
    };
    return {
      isTail: () => tail.current,
      press: () => { tail.current = false; },
      handlers: (piece) => ({
        onPointerDown(e) {
          if (e.button !== 0 || drag.current) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = { piece, id: e.pointerId, x: e.clientX, y: e.clientY, moving: false };
        },
        onPointerMove,
        onPointerUp(e) {
          const onto = under(e), was = end(e);
          if (!was) return;
          // Der Klick zum Loslassen kommt gleich danach.
          tail.current = true;
          setTimeout(() => { tail.current = false; });
          now.current.drop(piece, onto && (onto.dataset.place ?? null));
        },
        onPointerCancel: end,
      }),
    };
  }, []);
}
