// Schrift im Bild (`text`, FA-E-41): eine Lichtlinie, die erste Zeile darüber, alle weiteren darunter. Aussehen: ui/sceneText.css.
import { MathUtils } from "three";
import type { PlayOf } from "../../../../world/sceneSchema.ts";
import type { Playing } from "./playing.ts";

/** Sekunden: Die Linie beginnt so lange vor der ersten Zeile, Linie und Zeilen brauchen so lange, um ganz da zu sein, das Ganze so lange zum Auf- und zum Abblenden. */
const LEAD = 0.7, RISE = 1.6, FADE_IN = 0.6, FADE_OUT = 0.8;
/** Alles von 0 bis 1, `line` ist die Länge der Linie */
export type TextState = { share: number; line: number; lines: readonly number[] };
/** `remove`: `soft` blendet aus, sonst verschwindet die Schrift mit dem Bild. */
export type TextView = { draw(state: TextState): void; remove(soft: boolean): void };

/** Stand der Schrift, `undefined`, solange nichts zu sehen ist */
export function textAt({ at, until = Infinity, line = true }: Pick<PlayOf<"text">, "at" | "until" | "line">, t: number): TextState | undefined {
  const from = Math.max(0, Math.min(...at) - (line ? LEAD : 0)), rise = (start: number) => MathUtils.smoothstep(t, start, start + RISE);
  if (t < from || (t >= until && until !== Infinity)) return undefined;
  return { share: MathUtils.smoothstep(t, from, from + FADE_IN) * (until === Infinity ? 1 : 1 - MathUtils.smoothstep(t, until - FADE_OUT, until)), line: rise(from), lines: at.map(rise) };
}

/** Zeichnet mit HTML über dem Bild. Vorlesehilfen lesen die Schrift vor, sobald sie erscheint. */
export function createTextView(lines: readonly string[], line = true): TextView {
  const make = (tag: string, name: string, text = "") => { const e = document.createElement(tag); e.className = name; e.textContent = text; return e; };
  const root = make("div", "scene-text"), rule = make("div", "scene-text__line"), below = make("div", "scene-text__below"), [first, ...more] = lines.map((text) => make("p", "", text)) as [HTMLElement, ...HTMLElement[]];
  root.dataset.testid = "scene-text";
  root.setAttribute("role", "status");
  first.className = "scene-text__first";
  if (more.length === 0) root.dataset.single = "";
  if (!line) root.dataset.plain = "";
  below.append(...more);
  root.append(first, rule, below);
  document.body.append(root);
  return {
    draw({ share, line: long, lines: shown }) {
      root.style.opacity = share.toFixed(3);
      rule.style.setProperty("--share", long.toFixed(3));
      [first, ...more].forEach((e, i) => { e.style.opacity = shown[i]!.toFixed(3); });
    },
    remove(soft) {
      if (!soft) return root.remove();
      root.style.transition = `opacity ${FADE_OUT}s ease-out`;
      root.style.opacity = "0";
      setTimeout(() => root.remove(), FADE_OUT * 1000);
    },
  };
}

export function createText(play: PlayOf<"text">, viewOf: (lines: readonly string[], line?: boolean) => TextView): Playing {
  let view: TextView | undefined;
  const remove = (soft: boolean) => { view?.remove(soft); view = undefined; };
  return {
    update({ since }) {
      const t = since(play.mark), state = t === undefined ? undefined : textAt(play, t);
      if (state) (view ??= viewOf(play.lines, play.line)).draw(state); else remove(false);
    },
    end: ({ cut }) => remove(!cut),
  };
}
