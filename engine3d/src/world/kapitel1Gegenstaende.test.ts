// Die Gegenstände von Kapitel 1 im Inventar: Jeder hat ein Modell, die Zettel tragen den Text aus item.json, und ähnliche Dinge sind am
// Umriss zu unterscheiden. `room3d` meldet nur, was in einem Raum liegt, Geschenktes und Gebrautes prüft allein dieser Test.
import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { Box3, Vector3 } from "three";
import letter, { ADDRESS } from "../../assets-src/brief-kranke-mutter/index.ts";
import herb from "../../assets-src/heilkraut/index.ts";
import potion from "../../assets-src/heiltrank/index.ts";
import { createKit } from "../../assets-src/kit/index.ts";
import note, { HAND } from "../../assets-src/lagernotiz/index.ts";
import dew, { NOTE as DEW_NOTE } from "../../assets-src/mondtau/index.ts";
import mushrooms, { NOTE as MUSHROOM_NOTE } from "../../assets-src/pilze/index.ts";
import strong from "../../assets-src/starker-heiltrank/index.ts";
import { fitScale, measureItem } from "../ui/items/turntable.ts";

const at = (path: string): URL => new URL(`../../${path}`, import.meta.url);
const ITEMS = "kapitel1/content/items/";
const quoted = (id: string): string => (JSON.parse(fs.readFileSync(at(`${ITEMS}${id}/item.json`), "utf8")) as { description: string }).description.match(/„(.+?)“/)![1]!;
/** Vitas drei Dinge für die Waage (K1-R08) entstehen getrennt. Wer sie einbaut, streicht sie hier. */
const OPEN = new Set(["wolltuch", "haarspange", "alchemiebuch"]);

test("FA-G-02: Zu jedem Gegenstand von Kapitel 1 gibt es ein Modell", () => {
  const missing = fs.readdirSync(at(ITEMS)).filter((id) => !OPEN.has(id) && !fs.existsSync(at(`assets-src/${id}/index.ts`)));
  assert.deepEqual(missing, []);
});

test("FA-G-02: Auf Zetteln und Brief steht wörtlich, was item.json sagt", () => {
  for (const [id, text] of [["mondtau", DEW_NOTE.join(" ")], ["pilze", MUSHROOM_NOTE.join(" ")], ["lagernotiz", HAND.join(" ")], ["brief-kranke-mutter", ADDRESS]] as const) assert.equal(text, quoted(id), id);
});

test("FA-G-02: Die zwei Heiltränke unterscheiden sich im Umriss, alles füllt sein Fach", async () => {
  const slim = new Map<string, number>();
  for (const asset of [dew, mushrooms, herb, note, potion, strong, letter]) {
    const root = await asset.build(createKit(asset.id).kit), size = new Box3().setFromObject(root, true).getSize(new Vector3()), fit = measureItem(root), filled = 2 * fitScale(fit) * Math.max(fit.halfHeight, fit.radius);
    slim.set(asset.id, size.y / Math.max(size.x, size.z));
    assert.ok(filled > 0.7 && 2 * fit.halfHeight * fitScale(fit) > 0.5, `${asset.id} füllt sein Fach nicht`);
    if (asset === note || asset === letter) assert.ok(size.z < size.x * 0.25, `${asset.id} steht nicht aufrecht`);
  }
  const [low, high] = [slim.get(potion.id)!, slim.get(strong.id)!];
  assert.ok(high > low * 1.25, `Höhe zu Breite ${low.toFixed(2)} gegen ${high.toFixed(2)}`);
});
