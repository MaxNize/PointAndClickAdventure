// Figuren und Gegenstände ohne Quelle fallen in der Prüfung auf, nicht erst im Browser.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test, { type TestContext } from "node:test";
import step from "../../tools/check/steps/room3d.mjs";
import { ROOT } from "../../tools/lib/alias.mjs";
import { createFigure, FIGURES } from "./figures.ts";
import { createRoomHost } from "./roomHost.ts";
import { checkSources } from "./sourceChecks.ts";

type Content = Parameters<typeof checkSources>[0];
const NEW = "gibt-es-nicht", FILE = "content/rooms/keller/room.json", SPEC = `world3d/figuren/${NEW}.json`;
const keller = (characters: string[], items: string[] = []) => ({ rooms: new Map([["keller", { def: { characters: characters.map((character) => ({ character })), items: items.map((item) => ({ item })) } }]]) }) as unknown as Content;
const found = (content: Content, sources: string[], files: Record<string, unknown> = {}) => checkSources(content, { hasSource: (id) => sources.includes(id), files }).map((i) => `${i.level} ${i.file} ${i.path} ${i.code}`);

test("FA-E-40: eine Figur braucht Quelle und Angaben, außer sie hat einen Graukasten", () => {
  const error = [`error ${FILE} characters[0].character room3d.figure-missing`];
  assert.deepEqual(found(keller([NEW]), [NEW], { [SPEC]: {} }), []);
  assert.deepEqual(found(keller([NEW]), [], { [SPEC]: {} }), error);
  assert.deepEqual(found(keller([NEW]), [NEW]), error);
  assert.deepEqual(found(keller([NEW, "lio", NEW]), []), error, "mehrere Plätze, eine Meldung");
  assert.deepEqual(found(keller(Object.keys(FIGURES)), []), []);
});

test("FA-E-40: die Meldung nennt genau das, was fehlt, und den nächsten Schritt", () => {
  const text = (sources: string[], files = {}) => checkSources(keller([NEW]), { hasSource: (id) => sources.includes(id), files })[0]!.message;
  assert.match(text([], { [SPEC]: {} }), /fehlt assets-src\/gibt-es-nicht\/index\.ts, .*npm run neu -- figur.*npm run assets -- gibt-es-nicht/);
  assert.match(text([NEW]), /fehlt world3d\/figuren\/gibt-es-nicht\.json, /);
  assert.match(text([]), /index\.ts und world3d/);
});

test("FA-E-40: ein Gegenstand ohne Quelle ist nur offen, dort steht ein grauer Körper", () => {
  assert.deepEqual(found(keller([], ["muenze", "ring"]), ["ring"]), [`open ${FILE} items[0].item item3d.asset-missing`]);
});

test("FA-E-40: genau die Figuren, die die Prüfung meldet, baut auch das Spiel nicht, und ihr Raum wird nie bereit", async (t) => {
  t.mock.method(console, "error", () => {});
  const turn = () => new Promise<void>((go) => setTimeout(go, 0));
  for (const [id, ready] of [[NEW, false], ["lio", true]] as const) {
    const host = createRoomHost<string>({
      first: "a", rings: () => [["keller"]], pinned: () => ["a"], budget: { megabytes: 999 }, megabytes: () => 1, turn, delay: turn,
      work: { load: () => Promise.resolve({ files: "", missing: false }), *build() { yield "Bühne"; createFigure(id); }, warm: () => Promise.resolve(), free() {}, complete: () => Promise.resolve(false) },
    });
    await host.want("keller");
    assert.deepEqual([host.ready("keller"), found(keller([id]), []).length === 0], [ready, ready], id);
  }
});

/** Funde des ganzen Prüfschritts an einer Kopie von Demo und Hauptspiel */
async function checked(t: TestContext) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "quelle-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  for (const dir of ["hauptspiel/content", "hauptspiel/world3d", "world3d", "content3d"]) fs.cpSync(path.join(ROOT, dir), path.join(root, dir), { recursive: true });
  const { errors, warnings } = await step.run({ root });
  return { errors: errors.filter((e) => e.includes("room3d.figure-missing")), warnings: warnings.filter((w) => w.includes("item3d.asset-missing")) };
}

test("FA-E-40: der Prüfschritt meldet eine Figur ohne Quelle mit Spiel, Datei und Stelle, der heutige Stand hat keine", async (t) => {
  assert.deepEqual(await checked(t), { errors: [], warnings: [] });
  const gone = "cura-lana-adoptivmutter", exists = fs.existsSync.bind(fs);
  // Die Figur gibt es im Inhalt, nur ihre Quelle nicht: `hasSource` fragt den Ordner des Tests und den echten.
  t.mock.method(fs, "existsSync", (p: string) => !p.endsWith(path.join("assets-src", gone, "index.ts")) && exists(p));
  const { errors } = await checked(t), here = errors.filter((e) => e.includes("/vorplatz/"));
  assert.equal(here.length, 1);
  assert.match(here[0]!, new RegExp(`^hauptspiel: content/rooms/vorplatz/room\\.json › characters\\[0\\]\\.character: Zu „${gone}“ fehlt assets-src/${gone}/index\\.ts, .*\\(room3d\\.figure-missing\\)$`));
});
