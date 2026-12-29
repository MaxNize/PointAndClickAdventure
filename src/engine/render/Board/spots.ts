// Wo die Plätze eines Bretts im Bild liegen (FA-E-68): an ihren Klickzielen, sonst als Reihe über der Ablage.
import { useLayoutEffect, useState, type RefObject } from "react";
import type { Board } from "../../core/schema/index.ts";

export type Point = { x: number; y: number };
export type Spots = {
  /** Mitte eines Klickziels als Punkt des Fensters, `undefined`: gerade nicht im Raum */
  at(hotspot: string): Point | undefined;
  /** Ruft bei jeder Bewegung des Bildes. Die Rückgabe hört damit auf. */
  follow(listener: () => void): () => void;
};
type Size = { width: number; height: number };

const clamp = (v: number, low: number, high: number) => Math.max(low, Math.min(Math.max(low, high), v));
const ROUNDS = 24;

/** Rückt Plätze so weit auseinander, dass keiner einen anderen verdeckt, und hält sie in der Fläche. Punkte sind Mitten. */
export function spread(points: readonly Point[], { width, height }: Size, area: Size): Point[] {
  const inside = ({ x, y }: Point) => ({ x: clamp(x, width / 2, area.width - width / 2), y: clamp(y, height / 2, area.height - height / 2) });
  let now = points.map(inside);
  for (let round = 0; round < ROUNDS; round++) {
    let moved = false;
    for (let i = 0; i < now.length; i++) for (let j = i + 1; j < now.length; j++) {
      const a = now[i]!, b = now[j]!, dx = b.x - a.x, dy = b.y - a.y, tooX = width - Math.abs(dx), tooY = height - Math.abs(dy);
      if (tooX <= 0.5 || tooY <= 0.5) continue;
      const by = tooY <= tooX ? { x: 0, y: (tooY / 2) * (dy < 0 ? -1 : 1) } : { x: (tooX / 2) * (dx < 0 ? -1 : 1), y: 0 };
      now[i] = { x: a.x - by.x, y: a.y - by.y };
      now[j] = { x: b.x + by.x, y: b.y + by.y };
      moved = true;
    }
    if (!moved) break;
    now = now.map(inside);
  }
  return now;
}

/** Abstand zwischen zwei Plätzen, und ab dieser Bewegung (Bildpunkte) rückt ein Platz nach: Atmet die Kamera, bleibt er ruhig. */
const GAP = 12, STILL = 1.5;

/** Legt die Plätze an ihre Klickziele. Rückgabe: ob sie dort liegen. Fehlt eines im Bild, liegen alle als Reihe. */
export function useSpots(box: RefObject<HTMLDialogElement | null>, { places }: Board, spots: Spots | undefined): boolean {
  const [atTargets, setAtTargets] = useState(false);
  useLayoutEffect(() => {
    if (!spots || !places.every(({ at }) => at !== undefined)) return setAtTargets(false);
    const put = () => {
      const dialog = box.current, points = places.flatMap(({ at }) => spots.at(at!) ?? []), all = points.length === places.length;
      setAtTargets(all);
      if (!dialog || !all || !atTargets) return;
      const own = dialog.getBoundingClientRect(), tray = dialog.querySelector("[data-tray]")!.getBoundingClientRect();
      const boxes = [...dialog.querySelectorAll<HTMLElement>("[data-place]")];
      const size = { width: Math.max(...boxes.map((b) => b.offsetWidth)) + GAP, height: Math.max(...boxes.map((b) => b.offsetHeight)) + GAP };
      const area = { width: own.width, height: tray.top - own.top };
      spread(points.map(({ x, y }) => ({ x: x - own.left, y: y - own.top })), size, area).forEach(({ x, y }, i) => {
        const { style } = boxes[i]!;
        if (style.left && Math.hypot(parseFloat(style.left) - x, parseFloat(style.top) - y) < STILL) return;
        style.left = `${x}px`;
        style.top = `${y}px`;
      });
    };
    put();
    return spots.follow(put);
  }, [box, places, spots, atTargets]);
  return atTargets;
}
