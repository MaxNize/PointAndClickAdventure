// Kapitelname „Nigredo – Der erste Schnitt“ über dem Bild. Er blendet auf und verschwindet mit dem Schnitt, nie durch eine Blende.
import { MathUtils } from "three";
import { PARTING } from "./score.ts";
import "./chapter.css";

/** Knöpfe und Inventar ausblenden. Anders als `data-hide-ui` der Eröffnung bleiben die Sprechblasen stehen. */
export const withoutUi = (on: boolean) => { document.documentElement.toggleAttribute("data-farewell", on); };

export function createChapter() {
  let root: HTMLElement | undefined, parts: HTMLElement[] = [];
  const build = () => {
    root = document.createElement("div");
    root.className = "chapter";
    root.dataset.testid = "chapter";
    root.setAttribute("role", "status");
    parts = [["chapter__stage", "NIGREDO"], ["chapter__line", ""], ["chapter__name", "Der erste Schnitt"]].map(([name, text]) => {
      const e = document.createElement(name === "chapter__line" ? "div" : "p");
      e.className = name!; e.textContent = text!; root!.append(e);
      return e;
    });
    document.body.append(root);
  };
  const hide = () => { root?.remove(); root = undefined; };
  return {
    hide,
    /** `t`: Sekunden seit Beginn des letzten Blicks */
    update(t: number) {
      if (t < PARTING.name) { hide(); return; }
      if (!root) build();
      const rise = (after: number) => MathUtils.smoothstep(t, PARTING.name + after, PARTING.name + after + 1.6);
      root!.style.opacity = MathUtils.smoothstep(t, PARTING.name, PARTING.name + 0.6).toFixed(3);
      parts[1]!.style.setProperty("--share", rise(0).toFixed(3));
      parts[0]!.style.opacity = rise(0.7).toFixed(3); parts[2]!.style.opacity = rise(1.4).toFixed(3);
    },
  };
}
