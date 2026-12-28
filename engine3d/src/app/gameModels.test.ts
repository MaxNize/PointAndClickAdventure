// Welche Modelle ein Spiel laden kann, für Laufzeit und Auslieferung dieselbe Regel.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { GAMES } from "../../tools/lib/games.mjs";
import { loadGame } from "../world/loadGame.ts";
import { chooseModels } from "./modelFiles.ts";
import { firstModels, modelsOf, namedModels } from "./gameModels.ts";
import { assetsOf } from "./roomWork.ts";

const prolog = loadGame({ content: GAMES.hauptspiel.content, world: GAMES.hauptspiel.world }), named = namedModels(prolog, ["vita"]);

test("FA-E-61: Räume, Übergaben, Figuren, Gegenstände, Rezeptbuch und Spielfigur stehen auf der Liste, Gebautes aus anderen Spielen nicht", () => {
  for (const room of prolog.content.rooms.keys()) for (const id of assetsOf(room, prolog)) assert.ok(named.has(id), id);
  for (const id of ["vita", "rezeptbuch", ...prolog.content.items.keys(), ...[...prolog.content.recipes.values()].map((r) => r.def.result)]) assert.ok(named.has(id), id);
  assert.deepEqual(modelsOf(prolog, ["vita"], ["foyer-huelle", "lio", "lio-fein", "rezeptbuch", "vita", "vita-fein"]), ["rezeptbuch", "vita", "vita-fein"]);
  assert.ok(!namedModels({ ...prolog, content: { ...prolog.content, recipes: new Map(), rooms: new Map(), items: new Map() } }, []).size, "ohne Rezepte kein Buch");
});

test("FA-E-61: Die feine Fassung, die das Spiel statt der normalen lädt, steht mit auf der Liste", async () => {
  const built = ["vita", "vita-fein"], asked: string[] = [];
  await chooseModels("fein", built, (url) => { asked.push(url); return Promise.reject(new Error("egal")); })("/vita.glb").catch(() => {});
  assert.ok(asked.every((url) => modelsOf(prolog, ["vita"], built).includes(url.slice(1, -4))), String(asked));
});

test("FA-E-61: Vor dem Titel lädt nur der Startraum mit der Spielfigur", () => {
  const { startRoom } = prolog.content.game!, first = firstModels(prolog, startRoom, ["vita"], [...named]);
  assert.deepEqual([...first].sort(), [...new Set(["vita", ...assetsOf(startRoom, prolog)])].sort());
  assert.ok(first.length < named.size / 2);
});

/** Seiten, die nie online gehen, und Helfer der Tests */
const OFFLINE = /^(figurenraum|probe|viewer)\/|\.test\.|\/test[A-Z]/, SOURCE = path.join(import.meta.dirname, "..");
test("FA-E-61: Nur diese Stellen laden Modelle oder Licht. Kommt eine dazu, gehört ihre Regel nach gameModels.ts, sonst fehlt das Modell online", () => {
  const files = fs.readdirSync(SOURCE, { recursive: true }).map((f) => String(f).replaceAll("\\", "/")).filter((f) => /\.tsx?$/.test(f) && !OFFLINE.test(f));
  const loading = files.filter((f) => /\b(loadGlb|loadBuilt|loadLights|createFetchFile|GLTFLoader)\(|[^.\w]fetch\(/.test(fs.readFileSync(path.join(SOURCE, f), "utf8")));
  assert.deepEqual(loading.sort(), ["app/roomFiles.ts", "app/roomLight.ts", "render/baked/loadLights.ts", "ui/book/stage.ts", "ui/book/warm.ts", "ui/items/studio.ts", "world/assetStore.ts", "world/assets.ts", "world/fetchFile.ts"]);
});
