// Ring und Hinweis zum Gedrückthalten, unten rechts über allem. Es gibt sie nur, solange etwas zu sehen ist. Aussehen: ui/styles/hold.css.
import type { HoldLook } from "./hold.ts";

export const HOLD_TEXT = "Halten zum Überspringen";
export type HoldView = { show(look: Readonly<HoldLook>): void; hide(): void };

export function createHoldRing(): HoldView {
  let root: HTMLElement | undefined, text: HTMLElement, ring: SVGElement;
  const build = () => {
    root = document.createElement("div");
    root.className = "hold";
    root.dataset.testid = "hold";
    root.innerHTML = '<p role="status"></p><svg viewBox="0 0 40 40" aria-hidden="true"><circle class="hold__disc" cx="20" cy="20" r="19"/><circle class="hold__track" cx="20" cy="20" r="14"/><circle class="hold__fill" cx="20" cy="20" r="14" pathLength="1"/></svg>';
    [text, ring] = [root.querySelector("p")!, root.querySelector("svg")!];
    document.body.append(root);
  };
  return {
    show(look) {
      if (!root) build();
      // Der Text kommt erst dazu, wenn er zu sehen ist: Dann lesen Vorlesehilfen ihn auch erst dann vor.
      const words = look.text > 0 ? HOLD_TEXT : "";
      if (text.textContent !== words) text.textContent = words;
      text.style.opacity = look.text.toFixed(3);
      ring.style.opacity = look.ring.toFixed(3);
      ring.style.setProperty("--fill", look.fill.toFixed(4));
    },
    hide() { root?.remove(); root = undefined; },
  };
}
