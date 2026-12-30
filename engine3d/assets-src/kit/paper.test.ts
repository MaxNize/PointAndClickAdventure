// Papierbausatz und die Gegenstände aus Kapitel 2 und 3: Schrift wie im Inhalt, aufrecht fürs Fach.
import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { Box3, Vector3 } from "three";
import { fitScale, measureItem } from "../../src/ui/items/turntable.ts";
import letter, { FATHER, MOTHER } from "../brief-der-eltern/index.ts";
import glove from "../handschuh-rechts/index.ts";
import { VERSE } from "../halle-flugblatt/index.ts";
import painted from "../holzkeil-lackiert/index.ts";
import wedge from "../holzkeil/index.ts";
import file, { BED, NOTES } from "../krankenakte/index.ts";
import list, { BEDS } from "../krankenliste/index.ts";
import notebook from "../notizbuch-bruder/index.ts";
import shade from "../schattentinktur/index.ts";
import lacquer from "../tarnlack/index.ts";
import slip, { HAND } from "../zettel-fides/index.ts";
import { createKit } from "./index.ts";
import { paper, pen, ribbons } from "./paper.ts";

const read = <T>(file: string): T => JSON.parse(fs.readFileSync(new URL(`../../kapitel2/content/${file}`, import.meta.url), "utf8")) as T;
const page = (book: string, nr: number): string => read<{ pages: { text: string }[] }>(`books/${book}.json`).pages[nr]!.text;
const description = (id: string): string => read<{ description: string }>(`items/${id}/item.json`).description;

test("FA-E-32: Auf Zettel, Brief, Flugblatt, Liste und Akte steht wörtlich, was der Inhalt sagt", () => {
  assert.equal(HAND.join(" "), page("zettel-fides", 0));
  assert.equal(MOTHER.join(" "), page("brief-der-eltern", 0));
  assert.equal(FATHER.join(" "), page("brief-der-eltern", 4));
  assert.equal(VERSE.join("\n"), page("flugblatt", 0));
  const word = { 1: "Bett eins", 3: "Drei", 4: "Vier", 6: "Sechs" } as const;
  assert.equal(BEDS.map(([bed, name]) => `${word[bed]}: ${name || "ein Strich"}.`).join(" "), description("krankenliste"));
  assert.ok(description("krankenakte").startsWith(`„Bett ${BED}. ${NOTES.join(" ")}“`));
});

test("FA-E-32: Die Gegenstände füllen ihr Fach, Blätter, Mappe, Heft und Handschuh zeigen ihre breite Seite nach vorn", async () => {
  for (const asset of [list, file, slip, letter, notebook, glove, shade, lacquer, wedge, painted]) {
    const root = await asset.build(createKit(asset.id).kit), size = new Box3().setFromObject(root, true).getSize(new Vector3()), fit = measureItem(root);
    assert.ok(2 * fit.halfHeight * fitScale(fit) > 0.25, `${asset.id} füllt nur ${(2 * fit.halfHeight * fitScale(fit)).toFixed(2)} seines Fachs`);
    if (asset.id !== shade.id && asset.id !== lacquer.id) assert.ok(size.z < size.x * 0.6, `${asset.id}: ${size.toArray().map((v) => v.toFixed(3)).join(" × ")}`);
  }
});

test("FA-E-32: Schrift liegt vor dem Blatt, auch im Knick, und gerade Striche bleiben Striche", () => {
  const { kit } = createKit("papiertest"), { page: sheet, lay } = paper(kit, { wide: 0.1, high: 0.1, seed: "test", folds: { x: [[0, 0.006]] } });
  const line = lay([ribbons([[[-0.04, 0.05], [0.04, 0.05]]], 0.0005)]), at = line.getAttribute("position"), from = sheet.getAttribute("position");
  line.computeBoundingBox();
  assert.ok(line.boundingBox!.max.x - line.boundingBox!.min.x > 0.079);
  for (let i = 0; i < at.count; i++) {
    let near = Infinity, z = 0;
    for (let k = 0; k < from.count; k++) { const d = Math.hypot(from.getX(k) - at.getX(i), from.getY(k) - at.getY(i)); if (d < near - 1e-6 || (d < near + 1e-6 && from.getZ(k) > z)) { near = d; z = from.getZ(k); } }
    assert.ok(at.getZ(i) > z - 0.0012, `Punkt ${i}: ${at.getZ(i)} vor ${z}`);
  }
});

test("FA-E-32: Ein Komma ist auch in kleiner Schrift ein Strich nach unten, kein Punkt", () => {
  const { kit } = createKit("kommatest"), low = (text: string) => { const g = pen(kit, [text], [0, 0], { size: 0.01, wide: 0.00095, seed: "satz" }); g.computeBoundingBox(); return g.boundingBox!.min.y; };
  assert.ok(low(",") < low(".") - 0.0005, `Komma ${low(",")}, Punkt ${low(".")}`);
});
