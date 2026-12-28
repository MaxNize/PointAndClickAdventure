// Ein Wort des Pausenmenüs in der Schrift des Namens. Fehlt es in `words.ts`, steht es in der Schrift der Seite da.
import { Lettering, type Word } from "./Wordmark.tsx";
import { WORDS } from "./words.ts";

const isWord = (text: string): text is Word => text in WORDS;
export function MenuWord({ text }: { text: string }) {
  const word = text.toLocaleUpperCase("de");
  return isWord(word) ? <Lettering word={word} /> : <span aria-hidden>{text}</span>;
}
