// Schieber über dem Bild: links die Zeichnung, rechts der gebaute Raum. Ziehen überall, Pfeiltasten am Griff.
import "./compare.css";
import { clampShare } from "./plan.ts";

export type Slider = {
  readonly drawing: HTMLElement;
  /** Stellung im Bild, 0 bis 1 */
  show(share: number): void;
  remove(): void;
};

export function createSlider(room: HTMLElement, { onMove, onClose, share }: { share: () => number; onMove(share: number): void; onClose(): void }): Slider {
  const make = (className: string, text = "") => { const e = document.createElement("div"); e.className = className; e.textContent = text; return e; };
  const layer = make("compare"), drawing = make("compare__drawing"), bar = make("compare__bar"), knob = make("compare__knob");
  layer.dataset.testid = "compare";
  const left = make("compare__sign compare__sign--left", "Gezeichnet"), right = make("compare__sign compare__sign--right", "Gebaut"), hint = make("compare__hint", "Ziehen vergleicht, V oder Esc schließt");
  drawing.setAttribute("aria-hidden", "true");
  Object.assign(bar, { tabIndex: 0, role: "slider", ariaLabel: "Anteil der Zeichnung", ariaValueMin: "2", ariaValueMax: "98" });
  bar.append(knob);
  layer.append(drawing, left, right, bar, hint);
  room.append(layer);

  const to = (e: PointerEvent) => { const r = layer.getBoundingClientRect(); onMove(clampShare((e.clientX - r.left) / r.width)); };
  layer.addEventListener("pointerdown", (e) => { if (e.button !== 0) return; e.preventDefault(); layer.setPointerCapture(e.pointerId); bar.focus({ preventScroll: true }); to(e); });
  layer.addEventListener("pointermove", (e) => { if (layer.hasPointerCapture(e.pointerId)) to(e); });
  // Klicks und Rechtsklicks gehören hier dem Schieber, der Raum darunter bekommt keinen davon.
  for (const type of ["click", "contextmenu"]) layer.addEventListener(type, (e) => { e.preventDefault(); e.stopPropagation(); });
  const onKey = (e: KeyboardEvent) => {
    const step = { ArrowLeft: -0.05, ArrowRight: 0.05, Home: -1, End: 1 }[e.key];
    if (e.key === "Escape") onClose();
    else if (step !== undefined && !e.ctrlKey && !e.altKey && !e.metaKey) onMove(clampShare(share() + step));
    else return;
    e.preventDefault();
    e.stopPropagation();
  };
  // In der Erfassungsphase, sonst gingen die Pfeile an einen Knopf der Oberfläche.
  window.addEventListener("keydown", onKey, true);
  const before = document.activeElement;
  bar.focus({ preventScroll: true });
  return {
    drawing,
    show(at) {
      layer.style.setProperty("--share", String(at));
      bar.ariaValueNow = String(Math.round(at * 100));
      left.style.opacity = String(Math.min(1, Math.max(0, (at - 0.1) * 12)));
      right.style.opacity = String(Math.min(1, Math.max(0, (0.9 - at) * 12)));
    },
    remove() {
      window.removeEventListener("keydown", onKey, true);
      layer.remove();
      if (before instanceof HTMLElement && before.isConnected) before.focus({ preventScroll: true });
    },
  };
}
