import assert from "node:assert/strict";
import test from "node:test";
import { basePath } from "./basePath.mjs";

test("FA-E-61: Der Unterpfad kommt aus BASE_PATH, mit und ohne Schrägstriche, Vorgabe ist die Wurzel", () => {
  for (const [given, path] of [[undefined, "/"], ["", "/"], ["/", "/"], ["PointAndClickAdventure", "/PointAndClickAdventure/"], ["/PointAndClickAdventure/", "/PointAndClickAdventure/"], ["a/b.c", "/a/b.c/"]]) assert.equal(basePath({ BASE_PATH: given }), path);
});

test("FA-E-61: Ein Pfad der Festplatte, eine ganze Adresse und ein Schritt nach oben sind Fehler", () => {
  for (const given of ["C:/Program Files/Git/PointAndClickAdventure/", "https://beispiel.de/spiel/", "../spiel"]) assert.throws(() => basePath({ BASE_PATH: given }), /^Error: pages\.base-invalid: /);
});
