// Umrisse für Schattenbilder aus Figurenmodellen: npm run umriss -- [name …] [--lieferung <ordner>] [--liste <datei.json>] [--blatt <datei.png>]
// Ohne Namen rechnet es alle aus der Liste. Gleichzeitig zeigt es, welche Umrisse sich am ähnlichsten sind. Anleitung: docs/schattenumrisse.md.
import fs from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { pairs } from "./compare.ts";
import { flatten, readModel, setPose } from "./figure.ts";
import { outline } from "./outline.ts";
import { sheet } from "./sheet.ts";
import { readShadows, readShapes, SHADOWS, svgOf, type Shape } from "./shapes.ts";

async function draw(name: string, shape: Shape, delivery?: string): Promise<void> {
  const model = await readModel(shape.figure, delivery);
  setPose(model, shape);
  const flat = flatten(model, shape.turn), d = outline(flat, shape.longest);
  fs.writeFileSync(path.join(SHADOWS, `${name}.svg`), svgOf(d));
  console.log(`${name.padEnd(20)} ${flat.height.toFixed(2)} m hoch, ${d.length} Zeichen`);
}

const { values, positionals } = parseArgs({ allowPositionals: true, options: { lieferung: { type: "string" }, liste: { type: "string" }, blatt: { type: "string" } } });
const shapes = readShapes(values.liste ?? path.join(SHADOWS, "haltungen.json")), wanted = positionals.length ? positionals : Object.keys(shapes);
for (const name of wanted) {
  if (!shapes[name]) throw new Error(`„${name}“ steht nicht in der Liste. Es gibt: ${Object.keys(shapes).join(", ")}`);
  await draw(name, shapes[name], values.lieferung);
}
const all = readShadows(), own = new Map(wanted.map((n) => [n, all.get(n)!]));
for (const { a, b, score } of pairs(own).slice(0, 5)) console.log(`${(score * 100).toFixed(0)} % gleich: ${a}, ${b}`);
if (values.blatt) { fs.writeFileSync(values.blatt, sheet([...own.values()])); console.log(`Blatt: ${values.blatt}`); }
