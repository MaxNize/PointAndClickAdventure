// Was die Eröffnung über das Bild legt: Zitat, Linie, Ortsschild, „Überspringen“ und die Blende. Alles folgt allein der Zeit.
import { MathUtils } from "three";
import { SKIP_TEXT } from "../../input/twice.ts";
import type { Marks } from "./ride.ts";

/** docs/creative/meta/kapitel-zitate.md */
const VERSES = ["„Wer im Dunkel nach der Antwort sucht,", "fragt der noch, wohin sein Weg ihn führt?", "Und ließe sich das Gestern schmerzlos lassen –", "wem gehörte dann das Morgen?“"], SOURCE = "Immotus Cerussa, De metu tenebrarum";
/** Storyboard des Prologs, Bild 2 */
const PLACE = "Akademie der Alchemie, 511 n. Ip";
/** Dauer der Blende in title.css */
const GONE_MS = 400;
const RISE = 1.5, LEAVE = 1.4;

const swell = (t: number, from: number, sec = RISE) => MathUtils.smoothstep(t, from, from + sec);
/** Deckkraft aller Teile zur Zeit `t` */
export const cardAt = (m: Marks, t: number) => {
  const stay = 1 - swell(t, m.quoteOut, LEAVE);
  return { verses: m.verses.map((at) => swell(t, at) * stay), source: 0.85 * swell(t, m.source) * stay, line: 1 - swell(t, m.quoteOut - 0.4, 2.6), sign: swell(t, m.sign[0], 0.7) * (1 - swell(t, m.sign[1], 0.7)) };
};

export function createCard(marks: Marks) {
  const root = document.createElement("div"), add = (tag: string, name: string, text = "", parent: Element = root) => { const e = document.createElement(tag); if (name) e.className = name; e.textContent = text; parent.append(e); return e; };
  root.className = "card";
  root.dataset.testid = "opening";
  root.ariaLive = "polite";
  const line = add("div", "card__line"), quote = add("blockquote", "card__quote"), verses = VERSES.map((v) => add("p", "", v, quote)), source = add("cite", "", SOURCE, quote);
  const sign = add("p", "card__sign", PLACE), skip = add("p", "card__skip", SKIP_TEXT), veil = add("div", "card__veil");
  const show = (e: HTMLElement, share: number) => { const text = share.toFixed(3); if (e.style.opacity !== text) e.style.opacity = text; };
  return {
    root,
    /** Räumt auf. Eine dunkle Blende geht dabei über dem Spiel wieder auf. */
    leave() { root.classList.add("card--gone"); setTimeout(() => root.remove(), GONE_MS); },
    /** `hint`, `dark`: Deckkraft von Hinweis und Blende */
    update(t: number, hint: number, dark: number) {
      const now = cardAt(marks, t);
      verses.forEach((v, i) => show(v, now.verses[i]!));
      show(source, now.source); show(line, now.line); show(sign, now.sign); show(skip, hint); show(veil, dark);
    },
  };
}
