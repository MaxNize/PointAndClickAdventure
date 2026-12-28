// Lesbare Bücher im Inhalt (FA-E-78): Laden, Schema, Verweise und je Prüfcode ein Fall, der ihn auslöst.
import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { repoRoot } from "../../../../tools/check/docs/lib.mjs";
import { readContent } from "../../../../tools/content/readContent.mjs";
import { validateContent } from "./validate.ts";

const FIXTURE = readContent(path.join(repoRoot(), "e2e", "fixtures", "content")).files;
const FILE = "content/books/lexikon.json", ITEM = "content/items/heft/item.json", ROOM = "content/rooms/testraum/room.json";
const page = (label, extra) => ({ label, text: "Text", ...extra });
const book = (extra) => ({ schemaVersion: 1, id: "lexikon", title: "Lexikon", start: "7", pages: [page("7"), page("9")], ...extra });
const load = (def, edit = () => {}) => { const files = structuredClone(FIXTURE); files[FILE] = def; edit(files); return validateContent(files); };
const codes = (def, edit) => load(def, edit).errors.map((e) => `${e.code} ${e.file}`);

test("FA-E-78: ein gültiges Buch wird geladen, 0 Fehler", () => {
  const { content, errors } = load(book());
  assert.deepEqual(errors, []);
  assert.deepEqual(content.books.get("lexikon"), { def: book(), file: FILE });
});

test("FA-E-78: Grenzen des Schemas: Text 600, Randbemerkung 60, Titel 36, Seitenzahl 6 Zeichen, 1 bis 40 Seiten", () => {
  const at = (n, extra) => page("7", { text: "x".repeat(600), note: "x".repeat(60), ...extra(n) }), long = "x".repeat(601);
  const many = (n) => Array.from({ length: n }, (_, i) => page(String(i + 7)));
  assert.deepEqual(codes(book({ title: "x".repeat(36), pages: [at(0, () => ({}))] })), []);
  assert.deepEqual(codes(book({ start: "123456", pages: [page("123456"), ...many(39)] })), []);
  const bad = [{ title: "x".repeat(37) }, { pages: [] }, { pages: many(41) }, { start: undefined }, { fremd: 1 },
    ...[{ text: long }, { text: "" }, { note: "x".repeat(61) }, { fremd: 1 }].map((e) => ({ pages: [page("7", e)] })), { pages: [page("7"), page("1234567")] }];
  for (const extra of bad) assert.ok(codes(book(extra)).includes(`content.schema ${FILE}`), JSON.stringify(extra).slice(0, 80));
});

test("FA-E-78: book.start-missing, wenn es die Seite aus start nicht gibt", () => {
  assert.deepEqual(codes(book({ start: "8" })), [`book.start-missing ${FILE}`]);
});

test("FA-E-78: book.page-duplicate je Seitenzahl, die mehrmals vorkommt", () => {
  assert.deepEqual(codes(book({ pages: [page("7"), page("9"), page("7"), page("7")] })), [`book.page-duplicate ${FILE}`]);
});

test("FA-E-78: ein Buch, das es nicht gibt, ist content.ref-missing, im Effekt und am Gegenstand", () => {
  const { errors } = load(book(), (files) => {
    files[ITEM].book = "fehlt";
    files[ROOM].hotspots["hotspot-kiste"].verbs.open.push({ type: "openBook", book: "auch-nicht" });
  });
  assert.deepEqual(errors.map((e) => [e.code, e.file, e.message.replace(/^.*: /, "")]).sort(), [
    ["content.ref-missing", ITEM, "Buch „fehlt“ gibt es nicht"], ["content.ref-missing", ROOM, "Buch „auch-nicht“ gibt es nicht"],
  ]);
  assert.match(errors.find((e) => e.file === ITEM).message, /^book: /);
});
