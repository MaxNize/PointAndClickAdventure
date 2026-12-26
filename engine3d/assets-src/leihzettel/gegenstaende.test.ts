// Die vier Gegenstände von Kapitel 1, die aus Schule und Lager kommen: aufrecht für Fach und Nahansicht, Schrift wie in item.json.
import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { Box3, Vector3, type Mesh } from "three";
import { fitScale, measureItem } from "../../src/ui/items/turntable.ts";
import piece from "../abgebrochener-schluessel/index.ts";
import book, { TITLE, YEAR } from "../geschichtsbuch/index.ts";
import { createKit } from "../kit/index.ts";
import key from "../lagerschluessel/index.ts";
import slip, { HAND } from "./index.ts";

const description = (id: string): string => (JSON.parse(fs.readFileSync(new URL(`../../kapitel1/content/items/${id}/item.json`, import.meta.url), "utf8")) as { description: string }).description;

test("FA-E-32: Auf Leihzettel und Geschichtsbuch steht wörtlich, was item.json sagt", () => {
  const [code, ...rule] = HAND, quoted = [...description("leihzettel").matchAll(/„(.+?)“/g)].map(([, text]) => text);
  assert.deepEqual([code, rule.join(" ")], quoted);
  assert.ok(description("geschichtsbuch").startsWith(`„${TITLE.join(" ")}“, von ${YEAR}.`));
});

test("FA-E-32: Schlüssel, Buch und Zettel stehen aufrecht und füllen ihr Fach, von vorn sieht man auf ihre breite Seite", async () => {
  for (const asset of [piece, key, book, slip]) {
    const root = await asset.build(createKit(asset.id).kit), size = new Box3().setFromObject(root, true).getSize(new Vector3()), fit = measureItem(root);
    assert.ok(size.z < size.x * 0.6, `${asset.id}: ${size.toArray().map((v) => v.toFixed(3)).join(" × ")}`);
    assert.ok(2 * fit.halfHeight * fitScale(fit) > 0.7, `${asset.id} füllt nur ${(2 * fit.halfHeight * fitScale(fit)).toFixed(2)} seines Fachs`);
  }
});

test("FA-E-32: Das Schlüsselstück ist rundum nur Schaft: Metall und Leim bleiben dicht an seiner Achse", async () => {
  const root = await piece.build(createKit(piece.id).kit), center = new Box3().setFromObject(root, true).getCenter(new Vector3()), axis = new Vector3(Math.sin((38 * Math.PI) / 180), Math.cos((38 * Math.PI) / 180), 0), p = new Vector3();
  let far = 0;
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    const at = (o as Mesh).geometry?.getAttribute("position");
    for (let i = 0; i < (at?.count ?? 0); i++) { p.fromBufferAttribute(at!, i).applyMatrix4(o.matrixWorld).sub(center); far = Math.max(far, p.addScaledVector(axis, -p.dot(axis)).length()); }
  });
  assert.ok(far < 0.0165, `${(far * 1000).toFixed(1)} mm`);
});
