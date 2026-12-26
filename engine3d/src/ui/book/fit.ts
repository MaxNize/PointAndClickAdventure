// Legt die unsichtbaren Knöpfe der Doppelseite genau über das Bild des Buchs. Sie behalten Fokus, Tasten und Vorlesetext.
import type { PerspectiveCamera } from "three/webgpu";
import { PAGE } from "@engine/render/RecipeBook/layout.ts";
import { matrix3d, projection, type XY } from "./project.ts";
import { REGISTER, registerAt, restMatrix, screenOf, textProjection, type Size } from "./view.ts";

/** Ecke zum Umblättern, in Maßen der Seite. Größe wie im Stylesheet. */
const CORNER = 80;
export const unitOf = (dialog: HTMLElement): number => (dialog.querySelector<HTMLElement>(".recipe-page")!.offsetWidth || PAGE.w) / PAGE.w;

/** Setzt das Fenster für `run` flach und unverzerrt, so wie es ohne 3D aussähe. */
export function measured<T>(dialog: HTMLElement, run: () => T): T {
  const placed = [...dialog.querySelectorAll<HTMLElement>("[data-placed]")].map((el) => [el, el.style.transform] as const);
  for (const [el] of placed) el.style.transform = "none";
  dialog.dataset.measure = "";
  try { return run(); } finally { delete dialog.dataset.measure; for (const [el, transform] of placed) el.style.transform = transform; }
}
export function fitButtons(dialog: HTMLElement, camera: PerspectiveCamera, size: Size, register: boolean): void {
  const unit = unitOf(dialog), rest = restMatrix(register), put = (el: HTMLElement, transform: string) => { el.dataset.placed = ""; el.style.transform = transform; };
  for (const side of ["left", "right"] as const) {
    const on = matrix3d(textProjection(camera, side, size, unit, rest));
    for (const page of dialog.querySelectorAll<HTMLElement>(`.recipe-page[data-side="${side}"]`)) put(page, on);
    const turn = dialog.querySelector<HTMLElement>(`[data-turn="${side === "left" ? "back" : "on"}"]`);
    if (turn) put(turn, `${on} translate(${(side === "left" ? 0 : PAGE.w - CORNER) * unit}px, ${(PAGE.h - CORNER + 30) * unit}px)`);
  }
  const list = dialog.querySelector<HTMLElement>(".recipe-register"), { w, h } = REGISTER, corners: XY[] = [[0, 0], [w, 0], [w, h], [0, h]];
  if (list) put(list, matrix3d(projection(corners.map(([x, y]) => [x * unit, y * unit]), corners.map(([x, y]) => screenOf(camera, registerAt(x, y), size, rest)))));
}
