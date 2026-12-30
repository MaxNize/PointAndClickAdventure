// Womit der Test der Auslieferung Namen aus einem späteren Kapitel sucht (FA-E-61): was der gemeinsame Code wirklich ausliefert und
// welche Stofffamilie nach einer Figur heißt. Die Ergebnisse sind Nummern, keine Namen: Die Meldung eines roten Laufs ist öffentlich.
import fs from "node:fs";
import path from "node:path";

/** Zeichenketten bleiben stehen, auch mit `//` oder Schrägstrich und Stern darin */
const COMMENT = /("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`)|\/\/.*|\/\*[^]*?\*\//g;
/** Quelltext ohne Kommentare. Die streicht auch der Build. */
export const withoutComments = (source) => source.replace(COMMENT, (_all, text) => text ?? "");

/** Code nur zum Prüfen: Tests, ihre Helfer (`testWorld.ts`) und alles, was Node oder die Werkzeuge braucht. Im Browser läuft davon nichts. */
export const isCheckCode = (file, source) => /(^|\/)test[A-Z][^/]*$|\.test\./.test(file) || /from "(node:|[./]*\/tools\/)/.test(source);

/** Was die Dateien `files` unter `dir` ausliefern: JSON ganz, Code ohne Kommentare, Prüfcode gar nicht */
export const shippedText = (dir, files) => files.map((file) => {
  const source = fs.readFileSync(path.join(dir, file), "utf8");
  if (file.endsWith(".json")) return source;
  return isCheckCode(file, source) ? "" : withoutComments(source);
}).join("\n");

/** Wörter in Namen von Stofffamilien, die wirklich den Stoff beschreiben, auch wenn sonst etwas so heißt. Sie stehen mit `stoffe.json` in jedem Build */
export const FABRIC = ["haut", "leder", "silber", "tuch"];
/** Einzelne Wörter aus Kennungen und Namen von Figuren, klein geschrieben */
export const wordsIn = (names) => [...new Set(names.flatMap((name) => name.toLowerCase().split(/[\s-]+/)))].filter((word) => !FABRIC.includes(word));

/** Kurze Wörter zählen nur als ganzer Teil: Drei Buchstaben stecken zufällig auch in anderen. */
const says = (part, word) => (word.length > 3 ? part.includes(word) : part === word);
/** Nummern (ab 1, Reihenfolge der Datei) der Stofffamilien, die nach einer Figur heißen */
export const namedAfter = (families, words) => families.flatMap((family, i) => (family.toLowerCase().split("-").some((part) => words.some((word) => says(part, word))) ? [i + 1] : []));
