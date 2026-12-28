// Der Figurenraum mit einer Lieferung in zwei Fassungen: zuordnen, prüfen, zeigen. Die feine entsteht im Test aus der normalen.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { checkDelivery } from "../../src/figurenraum/lieferung.ts";
import { hintFor, messageFor } from "../../src/figurenraum/lieferungTexte.ts";
import { trianglesIn } from "../../src/figurenraum/body.ts";
import { loadFigure } from "../check/figure.ts";
import { finer } from "../check/testFine.ts";
import { adopt, write } from "../figuren/adopt.ts";
import { countsOf } from "../figuren/hints.ts";
import { ROOT } from "../lib/alias.mjs";
import { inspect } from "./inspect.ts";
import { packagesOf, type Sent } from "./packages.ts";
import { zipOf } from "./zipOf.ts";

const ID = "unbekannte-person", FINE = `${ID}-fein.glb`, QUELLE = path.join(ROOT, "assets-src", ID, "quelle"), NAMES = [`${ID}.glb`, "figur.json", "materialien.json", "steckbrief.json"];
const normal: Record<string, Uint8Array> = Object.fromEntries(NAMES.map((n) => [n, new Uint8Array(fs.readFileSync(path.join(QUELLE, n)))])), glb = normal[`${ID}.glb`]!, both = { ...normal, [FINE]: new Uint8Array(finer(glb)) };
const sentIn = (folder: string, files: Record<string, Uint8Array>): Sent[] => Object.entries(files).map(([name, bytes]) => ({ path: folder ? `${folder}/${name}` : name, bytes }));
const without = (files: Record<string, Uint8Array>, name: string) => Object.fromEntries(Object.entries(files).filter(([n]) => n !== name));

test("FA-DEV-29: Die feine Fassung kommt als Ordner, lose, als ZIP und als ZIP im ZIP bei ihrer Figur an", () => {
  const zip = zipOf(Object.entries(both));
  for (const sent of [sentIn(ID, both), sentIn("", both), [{ path: `${ID}.zip`, bytes: zip }], [{ path: "alles.zip", bytes: zipOf([[`${ID}.zip`, zip]]) }]]) {
    const [one, ...more] = packagesOf(sent);
    assert.deepEqual([one!.id, Object.keys(one!.files).sort(), one!.errors, one!.warnings, one!.hints, more], [ID, [...NAMES, FINE].sort(), [], [], [], []], sent[0]!.path);
    assert.ok(Buffer.from(one!.files[FINE]!).equals(both[FINE]!) && Buffer.from(one!.files[`${ID}.glb`]!).equals(glb), "vertauscht");
  }
});

test("FA-DEV-29: Die feine Fassung wird nie für das Modell gehalten, falsche Namen werden genannt", () => {
  const [only] = packagesOf(sentIn(ID, without(both, `${ID}.glb`)));
  assert.deepEqual([only!.id, only!.files[`${ID}.glb`]], [ID, undefined]);
  const [odd] = packagesOf(sentIn("", { ...normal, "export-fein.glb": both[FINE] }));
  assert.match(odd!.errors.join(), /^figure\.source-invalid: Die feine Fassung heißt „export-fein\.glb“, nach dem Steckbrief muss sie „unbekannte-person-fein\.glb“ heißen$/);
  assert.ok(odd!.files[FINE]);
  const taken = new TextEncoder().encode(new TextDecoder().decode(normal["steckbrief.json"]).replace(ID, `${ID}-fein`)), [named] = packagesOf(sentIn("", { "steckbrief.json": taken, [FINE]: both[FINE]! }));
  assert.deepEqual([named!.id, named!.errors.length, /Die Endung „-fein“ gehört der feinen Fassung/.test(named!.errors[0]!)], [ID, 1, true]);
  // Neben dem Ordner statt darin: `npm run figur` nähme sie auch nicht, also sagt es der Raum
  const [beside] = packagesOf([...sentIn(ID, normal), { path: FINE, bytes: both[FINE] }]);
  assert.deepEqual([beside!.files[FINE], beside!.errors, beside!.hints.length], [undefined, [], 1]);
});

/**
 * Die Ausnahmen der Figur, wie sie zur Lieferung gehören. Im Projekt ist sie ein eigenes Asset im neuen Stil, dort sinkt beim Winken keine Hand
 * mehr in den Mantel, und der Eintrag dafür ist weg. Die Lieferung in `quelle/` hat die Schwäche noch, also bekommt das Abbild ihn zurück.
 */
function deliveredChanges(): Record<string, unknown> {
  const own = JSON.parse(fs.readFileSync(path.join(QUELLE, "../anpassung.json"), "utf8")) as Record<string, unknown>;
  const cloth = [{ chain: "schoss", what: "over", clip: "winken", accept: 0.02, why: "Beim Winken hängt die andere Hand am Mantel an und sinkt kurz ein. So ist die Haltung geliefert." }];
  return { ...own, cloth };
}

type Place = { project: string; see(files: Record<string, Uint8Array>): Promise<Awaited<ReturnType<typeof inspect>> & { files: string[]; box: string }> };
/** Ein Projekt, das von der Figur nur die Ausnahmen kennt, und je Lieferung ein eigener Ordner, danach ist alles weg. */
async function inProject(run: (place: Place) => Promise<void>): Promise<void> {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), "fein-")), project = path.join(home, "projekt");
  let count = 0;
  try {
    fs.mkdirSync(path.join(project, "assets-src", ID), { recursive: true });
    fs.writeFileSync(path.join(project, "assets-src", ID, "anpassung.json"), JSON.stringify(deliveredChanges(), null, 2));
    await run({ project, async see(files) {
      const box = path.join(home, String(count++)), folder = path.join(box, "lieferung", ID);
      fs.mkdirSync(folder, { recursive: true });
      for (const [name, data] of Object.entries(files)) fs.writeFileSync(path.join(folder, name), data);
      return { ...await inspect(project, box, { id: ID, errors: [], warnings: [], hints: [] }), files: fs.readdirSync(box).filter((f) => f.endsWith(".glb")).sort(), box };
    } });
  } finally { fs.rmSync(home, { recursive: true, force: true }); }
}

/** Eine Schwäche hat diese Figur selbst, sie steht mit Begründung in ihrer anpassung.json. Mehr Warnungen darf es nicht geben. */
const codes = (raw: readonly string[]) => raw.map((m) => messageFor(m).code), OWN = ["figure.cloth"];

test("FA-DEV-29: Fehlt die feine Fassung, gibt es 0 Fehler, 0 Warnungen mehr und genau einen Hinweis, mit ihr stehen beide da", () => inProject(async ({ project, see }) => {
  const one = await see(normal), two = await see(both);
  assert.deepEqual([one.light, one.errors, codes(one.warnings), codes(one.hints), one.fine], ["gelb", [], OWN, ["figure.fine-missing"], false]);
  assert.deepEqual([two.light, two.errors, two.hints, two.fine, two.files], [one.light, [], [], true, [FINE, `${ID}.glb`]]);
  // Der Raum zählt an der geladenen GLB und kommt auf dieselben Zahlen wie `npm run figur`
  const counted = await Promise.all([`${ID}.glb`, FINE].map(async (name) => trianglesIn((await loadFigure(new Uint8Array(fs.readFileSync(path.join(two.box, name))))).root)));
  assert.deepEqual(counted, countsOf(await adopt(project, ID, both, "")).map((c) => c.count));
}));

test("FA-DEV-29: Liegt es an der feinen Fassung, ist die normale trotzdem zu sehen", () => inProject(async ({ see }) => {
  const apart = await see({ ...normal, [FINE]: new Uint8Array(finer(glb, { change: (j) => { j.nodes.find((n) => n.name === "jaw")!.name = "kiefer"; } })) });
  assert.deepEqual([apart.light, codes(apart.errors), apart.hints, apart.fine, apart.spec?.id, apart.files], ["rot", ["figure.fine-mismatch"], [], false, ID, [`${ID}.glb`]]);
  const broken = await see({ ...normal, [FINE]: new TextEncoder().encode("<html>") });
  assert.deepEqual([broken.light, broken.errors, broken.spec?.id], ["rot", [`figure.source-invalid: ${FINE} ist keine GLB-Datei`], ID]);
}));

test("FA-DEV-29: Der Raum sagt, dass die feine Fassung des Projekts fehlt oder alt ist, und ändert nichts daran", () => inProject(async ({ project, see }) => {
  write(project, await adopt(project, ID, both, "01.01.2026"));
  const all = () => (fs.readdirSync(project, { recursive: true }) as string[]).sort().filter((f) => fs.statSync(path.join(project, f)).isFile()).map((f) => `${f} ${fs.statSync(path.join(project, f)).mtimeMs}`), was = all();
  const lost = await see(normal), said = lost.errors.map(messageFor);
  assert.deepEqual([lost.light, said.map((m) => m.code), lost.hints, lost.spec?.id], ["rot", ["figure.source-missing"], [], ID]);
  assert.ok(said[0]!.text.includes(FINE) && !said[0]!.text.includes("--"), said[0]!.text);
  const newer = new Uint8Array(finer(glb, { every: 50 })), old = await see({ ...both, [`${ID}.glb`]: newer }), [hint, ...more] = old.hints.map(hintFor);
  assert.deepEqual([old.light, old.errors, more, hint!.code], ["gelb", [], [], undefined], old.errors.join());
  assert.match(hint!.text, /^Die normale Fassung ist neu, .*Sonst ist nichts zu tun\.$/);
  assert.deepEqual(all(), was);
}));

test("FA-DEV-29: Der Hinweis auf nur eine Fassung nennt Dateinamen und Grenze", () => {
  const { text } = hintFor(`figure.fine-missing: keine feine Fassung, die normale gilt in beiden Einstellungen. Freiwillig: ${FINE}, höchstens 150.000 Dreiecke`);
  assert.match(text, /^Nur zur Info, an deiner Lieferung ist nichts falsch: .* Genauer: unbekannte-person-fein\.glb, höchstens 150\.000 Dreiecke$/);
});

test("FA-DEV-29: Was für beide Fassungen gleich lautet, steht nur einmal da", async (t) => {
  const warnings = ["figure.clip-times: Zeiten in walk", "figure.clip-times: feine Fassung: Zeiten in walk", "figure.cloth: feine Fassung: nur hier", "feine Fassung: ohne Code"];
  t.mock.method(globalThis, "fetch", async () => new Response(JSON.stringify({ figures: [{ id: ID, name: "", light: "gelb", errors: [], warnings }] })));
  const [seen] = await checkDelivery([new File(["{}"], "figur.json")]);
  assert.deepEqual([seen!.messages.map((m) => m.code), seen!.hints], [["figure.clip-times", "figure.cloth", "delivery.rule"], []]);
});
