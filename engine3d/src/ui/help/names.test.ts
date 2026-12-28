// Namen und Knöpfe, die vom Spiel abhängen: Titel im Tab, Überschrift der Hilfe und der Vergleich mit der Zeichnung.
import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { readContent } from "../../../../tools/content/readContent.mjs";
import { ROOT } from "../../../tools/lib/alias.mjs";
import { gameNamed, namesOf } from "../../../tools/lib/games.mjs";
import { hasDrawings, withStandIns } from "../../content/standInSvg.ts";
import config from "../../../vite.config.ts";
import { keysFor } from "./keys.ts";

const filesOf = (id: string) => readContent(`${ROOT}${gameNamed(id).content}`).files;

test("FA-E-39: Tab und Hilfe tragen die Namen des gewählten Spiels, ohne eigene Angabe einen aus dem Titel", () => {
  const names = (id: string) => { const { page, help } = namesOf(gameNamed(id)); return [page, help]; };
  assert.deepEqual(names("demo"), ["Das Kabinett der Kunststücke in 3D", "Besucherordnung"]);
  assert.deepEqual(names("hauptspiel"), ["Memento Auri", "Hausordnung"]);
  assert.equal(namesOf(gameNamed("hauptspiel")).chapter, "Prolog", "unter „Fortsetzen“ steht das Kapitel, nicht das Spiel");
  assert.deepEqual(namesOf({ id: "uebung", title: "Übung" }), { id: "uebung", title: "Übung", page: "Übung in 3D", help: "Hilfe", chapter: "Übung" });
});

test("FA-E-39: Der Titel steht schon in der Seite, bevor das Spiel lädt, und das Spiel ändert ihn nicht mehr", () => {
  const plugin = config.plugins!.flat().find((p) => p && "name" in p && p.name === "seitentitel") as unknown as { transformIndexHtml(html: string): string };
  // Ohne GAME läuft die Demo.
  assert.match(plugin.transformIndexHtml(fs.readFileSync(`${ROOT}index.html`, "utf8")), /<title>Das Kabinett der Kunststücke in 3D<\/title>/);
  assert.doesNotMatch(fs.readFileSync(`${ROOT}src/main.tsx`, "utf8"), /document\.title/);
});

test("FA-E-39: Der Vergleich mit der Zeichnung erscheint nur in einem Spiel mit gezeichneten Räumen", () => {
  assert.deepEqual(["demo", "hauptspiel", "kapitel1"].map((id) => hasDrawings(filesOf(id))), [true, false, false]);
  assert.ok(hasDrawings(withStandIns(filesOf("hauptspiel"))), "mit Ersatz hätte jeder Raum eine, deshalb zählt der gelesene Inhalt");
  const keys = (drawings: boolean, book: boolean) => keysFor({ drawings, book }).map(([[key]]) => key);
  assert.deepEqual([keys(true, false).includes("V"), keys(false, false).includes("V")], [true, false]);
  assert.deepEqual([keys(false, true).at(-1), keys(false, true).length], ["R", keys(true, false).length]);
});
