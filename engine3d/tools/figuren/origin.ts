// HERKUNFT.md einer gelieferten Figur: woher sie kommt, seit wann, und die Summen ihrer Dateien. Den ersten Text schreibt der
// Import, danach gehört er den Menschen: Eine neue Lieferung ändert darin nur Datum, Summen und den Namen in der Überschrift.
import { CHANGES_FILE, deliveryFiles, fineFile, knownFiles, ORIGIN_FILE, sha256, sumsOf, type Delivery, type Files } from "../../assets-src/kit/import/delivery.ts";
import { fail } from "../../assets-src/kit/import/read.ts";

const heading = ({ profile }: Delivery) => `# Herkunft: ${profile.name}`, row = (name: string, sum: string) => `| \`${name}\` | \`${sum}\` |`;
const DAY = /(übernommen am )\d{2}\.\d{2}\.\d{4}/;

export const firstOrigin = (delivery: Delivery, files: Files, day: string) => `${heading(delivery)}

Gelieferte Figur, unverändert übernommen am ${day} mit \`npm run figur\`. Die Dateien hier ändert niemand von Hand: Passen sie nicht zu den Summen, bricht der Bau ab (\`figure.source-changed\`). Anpassungen stehen in \`../${CHANGES_FILE}\`, eine neue Fassung kommt wieder mit \`npm run figur\` herein.

| Datei | SHA-256 |
|---|---|
${knownFiles(delivery.id).flatMap((name) => (files[name] ? [row(name, sha256(files[name]))] : [])).join("\n")}
`;

/** Zeile samt dem Umbruch davor. So stört es nicht, wenn hinter der Tabelle keiner mehr kommt. */
const withBreak = (text: string, line: string) => ["\r\n", "\n"].map((end) => end + line).find((part) => text.includes(part)) ?? line;

/** Zeile der feinen Fassung ergänzen, ändern oder streichen. Eine neue steht unter den Dateien, die es immer gibt, mit dem Umbruch der Datei. */
function withFine(text: string, id: string, now?: Uint8Array): string {
  const name = fineFile(id), sums = sumsOf(text), old = sums.get(name), next = now && row(name, sha256(now));
  if (old) return next ? text.replace(row(name, old), () => next) : text.replace(withBreak(text, row(name, old)), () => "");
  if (!next) return text;
  const last = deliveryFiles(id).map((n) => row(n, sums.get(n)!)).sort((a, b) => text.indexOf(a) - text.indexOf(b)).at(-1)!;
  return text.replace(last, () => last + (/\r?\n/.exec(text)?.[0] ?? "\n") + next);
}

/** Steht eine Datei zweimal in der Tabelle, trifft das Ersetzen nur eine Zeile. Ohne diese Probe lehnte erst der Bau die Figur ab. */
function proven(text: string, id: string, files: Files): string {
  const sums = sumsOf(text), wrong = knownFiles(id).filter((name) => sums.get(name) !== (files[name] && sha256(files[name])));
  return wrong.length ? fail("figure.source-invalid", `${ORIGIN_FILE} lässt sich nicht fortschreiben, die Zeile zu ${wrong.join(", ")} ließ sich nicht setzen. Jede Datei braucht in der Tabelle genau eine Zeile. Berichtigen oder die Datei löschen, dann entsteht sie neu`) : text;
}

/** `text`: was schon dasteht, `before`: die Lieferung, zu der es gehört, wenn sie sich noch lesen lässt. Alles von Hand Ergänzte bleibt, etwa wer die Figur gemacht hat. */
export function nextOrigin(text: string, before: Delivery | undefined, delivery: Delivery, files: Files, day: string): string {
  const names = deliveryFiles(delivery.id), sums = sumsOf(text), lost = names.filter((name) => !sums.has(name));
  if (lost.length || !DAY.test(text)) fail("figure.source-invalid", `${ORIGIN_FILE} lässt sich nicht fortschreiben, es fehlt ${[...lost, ...(DAY.test(text) ? [] : ["„übernommen am <Datum>“"])].join(", ")}. Ergänzen oder die Datei löschen, dann entsteht sie neu`);
  const dated = (before ? text.replace(heading(before), () => heading(delivery)) : text).replace(DAY, (_, words: string) => words + day);
  return proven(withFine(names.reduce((all, name) => all.replace(row(name, sums.get(name)!), () => row(name, sha256(files[name]))), dated), delivery.id, files[fineFile(delivery.id)]), delivery.id, files);
}
