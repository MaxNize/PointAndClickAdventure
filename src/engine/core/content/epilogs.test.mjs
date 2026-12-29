// Epilog im Inhalt (FA-E-79): Laden, Schema, Verweise und Flags.
import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { repoRoot } from "../../../../tools/check/docs/lib.mjs";
import { readContent } from "../../../../tools/content/readContent.mjs";
import { validateContent } from "./validate.ts";

const FIXTURE = readContent(path.join(repoRoot(), "e2e", "fixtures", "content")).files;
const FILE = "content/epilogs/abend.json", ROOM = "content/rooms/testraum/room.json";
const figure = (name, ...shades) => ({ figure: name, shades: shades.length ? shades : [{ as: "filled" }] });
const epilog = (extra) => ({ schemaVersion: 1, id: "abend", pictures: { reihe: { figures: [figure("anna")] } }, steps: [{ picture: "reihe", text: "Text" }], after: [], ...extra });
const load = (def, edit = () => {}) => { const files = structuredClone(FIXTURE); files[FILE] = def; edit(files); return validateContent(files); };
const codes = (def, edit) => load(def, edit).errors.map((e) => `${e.code} ${e.file}`);

test("FA-E-79: ein gültiger Epilog wird geladen, 0 Fehler", () => {
  const { content, errors } = load(epilog());
  assert.deepEqual(errors, []);
  assert.deepEqual(content.epilogs.get("abend"), { def: epilog(), file: FILE });
});

test("FA-E-79: Grenzen des Schemas: Text 240 Zeichen, 1 bis 30 Schritte, 1 bis 12 Figuren je Bild, jede einmal", () => {
  const steps = (n, text = "Text") => Array.from({ length: n }, () => ({ picture: "reihe", text }));
  const reihe = (...figures) => ({ pictures: { reihe: { figures } } }), row = (n) => reihe(...Array.from({ length: n }, (_, i) => figure(`f${i}`)));
  for (const extra of [{ steps: steps(30, "x".repeat(240)) }, row(12)]) assert.deepEqual(codes(epilog(extra)), []);
  const bad = [{ steps: [] }, { steps: steps(31) }, { steps: steps(1, "x".repeat(241)) }, { steps: steps(1, "") }, row(0), row(13), reihe(figure("anna"), figure("anna")), { after: undefined }, { fremd: 1 }];
  for (const extra of bad) assert.deepEqual(codes(epilog(extra)), [`content.schema ${FILE}`], JSON.stringify(extra).slice(0, 80));
});

test("FA-E-79: Zustände: nur filled, outline und golden, own nur bei golden, ohne if nur der letzte", () => {
  const as = (...shades) => codes(epilog({ pictures: { reihe: { figures: [figure("anna", ...shades)] } } }), (files) => { files[ROOM].onEnter = [{ type: "setFlag", flag: "da" }]; });
  const da = { flag: "da" };
  assert.deepEqual(as({ if: da, as: "golden", own: true }, { as: "outline" }), []);
  for (const shades of [[{ as: "grau" }], [{ as: "filled", own: true }], [{ as: "filled" }, { if: da, as: "outline" }]]) assert.deepEqual(as(...shades), [`content.schema ${FILE}`]);
});

test("FA-E-79: Bedingungen und Effekte eines Epilogs zählen bei Flags und Verweisen mit", () => {
  const { errors } = load(epilog({
    pictures: { reihe: { figures: [figure("anna", { if: { flag: "nie" }, as: "filled" }, { if: { flag: "danach" }, as: "golden" })] } },
    after: [{ type: "setFlag", flag: "danach" }, { type: "startDialog", dialog: "fehlt" }],
  }));
  assert.deepEqual(errors.map(({ code, file, message }) => [code, file, message]), [
    ["content.ref-missing", FILE, "after.1: Dialog „fehlt“ gibt es nicht"],
    ["content.flag-never-set", FILE, "pictures.reihe.figures.0.shades.0.if: Flag „nie“ wird nirgends gesetzt"],
  ]);
});
