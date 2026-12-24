// Drehen und Zoomen mit Maus und Tasten: ziehen mit der linken oder mittleren Taste, Rad, Q und E, Plus und Minus. Wer
// zieht, klickt nicht: Der Klick am Ende einer Drehung erreicht das Spiel nicht.
import { playArea } from "../../app/playArea.ts";
import type { FollowCamera } from "./follow.ts";

/** Ab so vielen Bildpunkten ist es eine Drehung und kein Klick mehr. */
const DRAG_PX = 7;
/** Grad je Breite und Höhe der Fläche, Grad und Faktor je Sekunde bei gedrückter Taste */
const SWEEP = { yaw: 70, pitch: 40 }, KEY_RATE = 30, KEY_ZOOM = 1.9;

export type FreeLook = { update(dt: number): void; dispose(): void };

/** `allowed`: Nur wenn die Folgekamera führt, hört sie auf die Hand. */
export function createFreeLook(canvas: HTMLElement, follow: FollowCamera, allowed: () => boolean): FreeLook {
  const off = new AbortController(), { signal } = off, keys = new Set<string>();
  let drag: { x: number; y: number; far: boolean } | undefined, swallow = false;
  const typing = (e: KeyboardEvent) => e.ctrlKey || e.altKey || e.metaKey || (e.target as Element | null)?.closest?.("input, textarea, dialog[open]");

  canvas.addEventListener("pointerdown", (e) => { swallow = false; if (e.button === 0 || e.button === 1) drag = { x: e.clientX, y: e.clientY, far: false }; }, { signal });
  window.addEventListener("pointermove", (e) => {
    follow.touch();
    if (!drag) return;
    if (!e.buttons) { drag = undefined; return; }
    const [dx, dy] = [e.clientX - drag.x, e.clientY - drag.y];
    if (!drag.far && Math.hypot(dx, dy) < DRAG_PX) return;
    drag = { x: e.clientX, y: e.clientY, far: true };
    if (allowed()) follow.steer({ yaw: (-dx / playArea.now.width) * SWEEP.yaw, pitch: (dy / playArea.now.height) * SWEEP.pitch });
  }, { signal });
  window.addEventListener("pointerup", () => { swallow = drag?.far ?? false; drag = undefined; }, { signal, capture: true });
  // Vor allen Zuhörern des Spiels: Die Pakete starten, bevor die Oberfläche hängt.
  window.addEventListener("click", (e) => { if (swallow && e.detail > 0) { e.stopImmediatePropagation(); e.preventDefault(); } swallow = false; }, { signal, capture: true });
  canvas.addEventListener("wheel", (e) => { e.preventDefault(); if (allowed()) follow.steer({ zoom: Math.exp(Math.max(-120, Math.min(120, e.deltaY)) * 0.0011) }); }, { signal, passive: false });
  window.addEventListener("keydown", (e) => { if (!typing(e)) keys.add(e.key.toLowerCase()); }, { signal });
  window.addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()), { signal });
  window.addEventListener("blur", () => { keys.clear(); drag = undefined; }, { signal });

  return {
    update(dt) {
      if (!keys.size || !allowed()) return;
      const yaw = (Number(keys.has("e")) - Number(keys.has("q"))) * KEY_RATE * dt, zoom = Number(keys.has("-")) - Number(keys.has("+"));
      if (yaw || zoom) follow.steer({ yaw, zoom: KEY_ZOOM ** (zoom * dt) });
    },
    dispose: () => off.abort(),
  };
}
