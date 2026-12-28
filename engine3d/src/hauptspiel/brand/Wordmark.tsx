// Schriftzug „Memento Auri“ und die Wörter des Menüs, alles gezeichnete Kurven ohne Schriftdatei. Die Größe bestimmt das umgebende
// Element, die Farbe `color`. Die Grundlinie liegt bei `WORDMARK.base` von `WORDMARK.height`, so stellt man ihn auf eine Linie.
import { WORDMARK } from "./wordmark.ts";
import { WORDS } from "./words.ts";

export const NAME = "Memento Auri";
const OUTLINE = WORDMARK.letters.map((l) => l.d).join("");

/** `quiet`: nur Schmuck, der Name steht schon an anderer Stelle für Screenreader */
export function Wordmark({ className, quiet = false }: { className?: string; quiet?: boolean }) {
  return (
    <svg className={className} viewBox={`0 0 ${WORDMARK.width} ${WORDMARK.height}`} {...(quiet ? { "aria-hidden": true } : { role: "img", "aria-label": NAME })}>
      <path fill="currentColor" d={OUTLINE} />
    </svg>
  );
}

export type Word = keyof typeof WORDS;
/** Ein Menüwort in der Schrift des Namens, 1em Versalhöhe. Der lesbare Text gehört als `aria-label` an den Knopf. */
export function Lettering({ word }: { word: Word }) {
  const { width, height, base, d } = WORDS[word];
  return <svg className="lettering" viewBox={`0 0 ${width} ${height}`} style={{ height: `${height / 700}em`, marginTop: `${(700 - base) / 700}em` }} aria-hidden><path fill="currentColor" d={d} /></svg>;
}
