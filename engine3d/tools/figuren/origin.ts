// HERKUNFT.md einer gelieferten Figur: woher sie kommt, seit wann, und die Summen ihrer Dateien. Den ersten Text schreibt der
// Import, danach gehört er den Menschen: Eine neue Lieferung ändert darin nur Datum, Summen und den Namen in der Überschrift.
import { CHANGES_FILE, deliveryFiles, ORIGIN_FILE, sha256, sumsOf, type Delivery, type Files } from "../../assets-src/kit/import/delivery.ts";
import { fail } from "../../assets-src/kit/import/read.ts";

const heading = ({ profile }: Delivery) => `# Herkunft: ${profile.name}`, row = (name: string, sum: string) => `| \`${name}\` | \`${sum}\` |`;
const DAY = /(übernommen am )\d{2}\.\d{2}\.\d{4}/;

export const firstOrigin = (delivery: Delivery, files: Files, day: string) => `${heading(delivery)}

Gelieferte Figur, unverändert übernommen am ${day} mit \`npm run figur\`. Die Dateien hier ändert niemand von Hand: Passen sie nicht zu den Summen, bricht der Bau ab (\`figure.source-changed\`). Anpassungen stehen in \`../${CHANGES_FILE}\`, eine neue Fassung kommt wieder mit \`npm run figur\` herein.

| Datei | SHA-256 |
|---|---|
${deliveryFiles(delivery.id).map((name) => row(name, sha256(files[name]))).join("\n")}
`;

/** `text`: was schon dasteht, `before`: die Lieferung, zu der es gehört. Alles von Hand Ergänzte bleibt, etwa wer die Figur gemacht hat. */
export function nextOrigin(text: string, before: Delivery, delivery: Delivery, files: Files, day: string): string {
  const names = deliveryFiles(delivery.id), sums = sumsOf(text), lost = names.filter((name) => !sums.has(name));
  if (lost.length || !DAY.test(text)) fail("figure.source-invalid", `${ORIGIN_FILE} lässt sich nicht fortschreiben, es fehlt ${[...lost, ...(DAY.test(text) ? [] : ["„übernommen am <Datum>“"])].join(", ")}. Ergänzen oder die Datei löschen, dann entsteht sie neu`);
  const dated = text.replace(heading(before), () => heading(delivery)).replace(DAY, (_, words: string) => words + day);
  return names.reduce((all, name) => all.replace(row(name, sums.get(name)!), () => row(name, sha256(files[name]))), dated);
}
