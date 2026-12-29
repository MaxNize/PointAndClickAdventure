// Figuren, die es nur in einem Kapitel gibt: Der Import schreibt ihre Angaben in dessen Schicht, und die Prüfung sieht dort nach (FA-E-61).
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test, type TestContext } from "node:test";
import { deliveryFiles } from "../../assets-src/kit/import/delivery.ts";
import step from "../check/steps/figuren.mjs";
import { edited } from "../check/testGlb.ts";
import { ROOT } from "../lib/alias.mjs";
import { adopt, write } from "./adopt.ts";
import { checkedSpecs, isDelivered, specFile } from "./specFile.ts";

const ID = "unbekannte-person", STOCK = `world3d/figuren/${ID}.json`, LAYER = `kapitel1/world3d/figuren/${ID}.json`, LOOK = "world3d/figurenlook/stufen.json";
const files = Object.fromEntries(deliveryFiles(ID).map((n) => [n, fs.readFileSync(path.join(ROOT, `assets-src/${ID}/quelle`, n))]));
type Json = Record<string, unknown>;

/** Leeres Projekt auf Zeit */
function project(t: TestContext) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "schicht-")), full = (name: string) => path.join(root, name);
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const put = (name: string, data: object | Uint8Array) => { fs.mkdirSync(path.dirname(full(name)), { recursive: true }); fs.writeFileSync(full(name), data instanceof Uint8Array ? data : JSON.stringify(data)); };
  const read = (name: string) => JSON.parse(fs.readFileSync(full(name), "utf8")) as Json;
  const take = async (sent = files, day = "01.01.2027") => { const result = await adopt(root, ID, sent, day); write(root, result); return result; };
  return { root, put, read, take, has: (name: string) => fs.existsSync(full(name)) };
}
const placeholder = JSON.parse(fs.readFileSync(path.join(ROOT, STOCK), "utf8")) as Json;

test("FA-E-61: Die vorhandene Datei sagt, wo die Angaben stehen, ohne eine der Inhalt des Kapitels", (t) => {
  const { root, put } = project(t);
  assert.equal(specFile(root, ID), STOCK);
  put(`kapitel1/content/characters/${ID}/character.json`, {});
  assert.equal(specFile(root, ID), LAYER);
  put(`hauptspiel/content/characters/${ID}/character.json`, {});
  assert.equal(specFile(root, ID), STOCK, "auch im Prolog, also für alle Spiele");
  put(LAYER, placeholder);
  assert.equal(specFile(root, ID), LAYER);
  put(STOCK, placeholder);
  assert.equal(specFile(root, ID), STOCK);
});

test("FA-E-61, FA-E-35: Die Lieferung ersetzt den Platzhalter in der Schicht und behält Bekanntschaft und Handarbeit, der Vorrat bleibt leer", async (t) => {
  const { put, read, take, has } = project(t), souls = [{ if: { flag: "fremde.wach" }, soul: "#ffe0a0" }], known = { flag: "fremde.vorgestellt" };
  put(LAYER, { ...placeholder, height: 1.2, role: "wichtig", acquaintance: { soul: "#445566", known, souls } });
  const first = await take();
  assert.deepEqual([first.state, first.specFile, first.writes.has(LAYER), has(STOCK)], ["neu", LAYER, true, false]);
  const { height, role, acquaintance } = read(LAYER);
  assert.deepEqual([height, role, acquaintance], [placeholder.height, "wichtig", { soul: "#ffcf6b", known, souls }]);
  assert.ok(first.replaced.includes("acquaintance.soul") && first.replaced.includes("height"), "der Lauf nennt, was vom Platzhalter wegfällt");
  put(LAYER, { ...read(LAYER), look: { ...read(LAYER).look as object, yaw: 40 } });
  const next = await take({ ...files, "steckbrief.json": Buffer.from(files["steckbrief.json"]!.toString().replace("#ffcf6b", "#112233")) }, "02.01.2027");
  assert.deepEqual([next.state, next.kept, has(STOCK)], ["geändert", ["look"], false]);
  assert.deepEqual([(read(LAYER).look as { yaw: number }).yaw, read(LAYER).acquaintance], [40, { soul: "#112233", known, souls }]);
});

test("FA-E-61, FA-E-76: Der Schritt figuren vermisst gelieferte Figuren auch in der Schicht, Platzhalter nicht", async (t) => {
  const { root, put, read, take } = project(t), errors = async () => (await step.run({ root })).errors;
  put(LOOK, fs.readFileSync(path.join(ROOT, LOOK)));
  put(LAYER, { ...placeholder, maxWidth: 0.1, acquaintance: { soul: "#445566", souls: [{ if: { flag: "fremde.wach" }, soul: "#ffe0a0" }] } });
  // Ein leuchtendes Netz in einer Farbe der Palette, die nicht wechseln kann
  put(`assets-out/${ID}.glb`, edited(files[`${ID}.glb`]!, (json) => { const { nodes } = json as unknown as { nodes: { mesh?: number; extras?: object }[] }; nodes.find((n) => n.mesh !== undefined)!.extras = { dark: "leuchten-gruen" }; }));
  assert.deepEqual([checkedSpecs(root), await errors()], [[], []], "Platzhalter");
  await take();
  put(LAYER, { ...read(LAYER), maxWidth: 0.1 });
  const found = (await errors()).join("\n");
  assert.deepEqual(checkedSpecs(root), [LAYER]);
  for (const rule of [/figure\.soul-fixed: Netz /, /cm breit in Ruhe, erlaubt sind 10/, /figure\.anchor-missing/]) assert.match(found, rule);
  put(`assets-src/${ID}/anpassung.json`, { schemaVersion: 1, reach: "l" });
  assert.match((await errors()).join("\n"), /figure\.import-stale: kapitel1\/world3d\/figuren\/unbekannte-person\.json: reach/);
  put(LAYER, { ...read(LAYER), id: "anders" });
  assert.match((await errors()).join("\n"), /room3d\.id-mismatch.*kapitel1\/world3d\/figuren|kapitel1\/world3d\/figuren.*room3d\.id-mismatch/);
});

test("FA-E-61, FA-E-35: Im Projekt prüft der Schritt jede gelieferte Figur genau einmal", () => {
  const specs = checkedSpecs(ROOT), delivered = fs.readdirSync(path.join(ROOT, "assets-src")).filter((id) => isDelivered(ROOT, id));
  assert.deepEqual(delivered.filter((id) => specs.filter((file) => file.endsWith(`/${id}.json`)).length !== 1), []);
  assert.ok(specs.some((file) => file.startsWith("kapitel1/")));
});
