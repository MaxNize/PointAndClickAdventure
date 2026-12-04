// Tests der SVG-Prüfungen im Validator (NF-V-01): Regeln für alle SVG-Dateien und die Raumstruktur.
// Grundlage sind die Testinhalte der E2E-Tests, im Speicher gezielt verändert.
import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { repoRoot } from "../../../../tools/check/docs/lib.mjs";
import { readContent } from "../../../../tools/content/readContent.mjs";
import { validateContent } from "../content/validate.ts";

const FIXTURE = path.join(repoRoot(), "e2e", "fixtures", "content");
const fixture = () => structuredClone(readContent(FIXTURE).files);
const ROOM_SVG = "content/rooms/testraum/room.svg";
const ROOM_JSON = "content/rooms/testraum/room.json";
const FIGUR = "content/characters/figur-a/character.svg";
const KUGEL = "content/items/kugel/world.svg";

/** Fehler nach einer Änderung der Testinhalte, als `<code> <datei> <meldung>`. */
function found(change) {
  const files = fixture();
  change(files);
  return validateContent(files).errors.map((e) => `${e.code} ${e.file} ${e.message}`);
}
const codes = (change) => found(change).map((e) => e.split(" ")[0]);
/** Fügt `snippet` vor dem schließenden </svg> ein. */
const append = (file, snippet) => (files) => void (files[file] = files[file].replace("</svg>", `${snippet}\n</svg>`));
const replace = (file, from, to) => (files) => void (files[file] = files[file].replace(from, to));

test("NF-V-01: die Testinhalte bestehen auch die SVG-Prüfungen mit 0 Fehlern", () => {
  assert.deepEqual(found(() => {}), []);
});

test("NF-V-01: kaputtes XML meldet svg.parse mit Zeile", () => {
  const [e] = found(replace(KUGEL, "</svg>", "</g>"));
  assert.match(e, /^svg\.parse content\/items\/kugel\/world\.svg kein gültiges SVG: Zeile 4:/);
});

test("NF-V-01: Wurzel ist nicht <svg> meldet svg.parse", () => {
  assert.deepEqual(found((f) => void (f[KUGEL] = "<g/>")), [`svg.parse ${KUGEL} kein gültiges SVG: Wurzelelement ist <g>, nicht <svg>`]);
});

test("NF-V-01: Raum mit anderer viewBox meldet svg.viewbox", () => {
  assert.deepEqual(codes(replace(ROOM_SVG, 'viewBox="0 0 1920 1080"', 'viewBox="0 0 1280 720"')), ["svg.viewbox"]);
});

test("NF-V-01: Figur ohne oder mit ungültiger viewBox meldet svg.viewbox", () => {
  assert.deepEqual(found(replace(FIGUR, ' viewBox="0 0 200 400"', "")), [`svg.viewbox ${FIGUR} viewBox fehlt`]);
  assert.deepEqual(codes(replace(FIGUR, 'viewBox="0 0 200 400"', 'viewBox="0 0 200 0"')), ["svg.viewbox"]);
});

test("FA-G-11: Inventar-Icon mit anderer viewBox als 0 0 128 128 meldet svg.viewbox", () => {
  const ICON = "content/items/kugel/icon.svg";
  assert.deepEqual(found(replace(ICON, 'viewBox="0 0 128 128"', 'viewBox="0 0 64 64"')), [`svg.viewbox ${ICON} viewBox muss „0 0 128 128“ sein`]);
  assert.deepEqual(codes(append(ICON, '<rect onclick="x()" width="1" height="1"/>')), ["svg.forbidden-attribute"]);
});

for (const el of ["<image href=\"#x\"/>", "<text>Hallo</text>", "<script>1</script>", "<foreignObject/>", "<style>g{}</style>"]) {
  test(`NF-V-01: verbotenes Element ${el.match(/^<(\w+)/)[1]} meldet svg.forbidden-element`, () => {
    assert.deepEqual(codes(append(KUGEL, el)), ["svg.forbidden-element"]);
  });
}

test("NF-V-01: Event-Attribut meldet svg.forbidden-attribute mit Zeile", () => {
  assert.deepEqual(found(replace(KUGEL, "<circle cx", '<circle onclick="x()" cx')), [
    `svg.forbidden-attribute ${KUGEL} Zeile 2: Event-Attribut onclick an <circle>`,
  ]);
});

test("NF-V-01: die Zeile ist die des Tag-Anfangs, auch bei mehrzeiligen Tags", () => {
  assert.deepEqual(found(replace(KUGEL, "<circle cx", '<circle\n    onclick="x()"\n    cx')), [
    `svg.forbidden-attribute ${KUGEL} Zeile 2: Event-Attribut onclick an <circle>`,
  ]);
});

test("NF-V-01: externer href und xlink:href melden svg.external-ref, interner Verweis ist erlaubt", () => {
  const snippet = '<use href="#x"/><use href="bild.svg#a"/><use xmlns:xlink="http://www.w3.org/1999/xlink" xlink:href="http://x.de/a.svg"/>';
  assert.deepEqual(codes(append(KUGEL, snippet)), ["svg.external-ref", "svg.external-ref"]);
});

test("NF-V-01: doppelte ID meldet svg.duplicate-id, falsches Format svg.id-format", () => {
  assert.deepEqual(codes(append(KUGEL, '<g id="glanz"/><g id="glanz"/><g id="Kopf_1"/>')), ["svg.duplicate-id", "svg.id-format"]);
});

test("NF-V-01: <filter> in einer Figur meldet svg.filter-in-character, im Raum ist er erlaubt", () => {
  const filter = '<defs><filter id="weich"/></defs>';
  assert.deepEqual(codes(append(FIGUR, filter)), ["svg.filter-in-character"]);
  assert.deepEqual(codes(replace(ROOM_SVG, "<defs>", `<defs><filter id="weich"/>`)), []);
});

test("NF-V-01: Hotspot außerhalb der Gruppe hotspots meldet room.hotspot-outside-group", () => {
  const files = (f) => {
    replace(ROOM_SVG, '<g id="layer-foreground">', '<g id="layer-foreground"><rect id="hotspot-tuer" width="1" height="1"/>')(f);
    f[ROOM_JSON].hotspots["hotspot-tuer"] = structuredClone(f[ROOM_JSON].hotspots["hotspot-kiste"]);
  };
  assert.deepEqual(codes(files), ["room.hotspot-outside-group"]);
});

test("NF-V-01: Hotspot nur im SVG meldet svg.hotspot-unmapped, nur in room.json room.hotspot-missing-in-svg", () => {
  assert.deepEqual(found(replace(ROOM_SVG, "hotspot-kiste", "hotspot-truhe")), [
    `svg.hotspot-unmapped ${ROOM_SVG} Zeile 24: „hotspot-truhe“ hat keinen Eintrag in room.json`,
    `room.hotspot-missing-in-svg ${ROOM_JSON} hotspots.hotspot-kiste: kein Element im SVG`,
  ]);
});

test("NF-V-01: Ebenenfehler meldet der Validator", () => {
  const change = (f) => {
    replace(ROOM_SVG, 'id="layer-background"', 'id="hintergrund"')(f);
    delete f[ROOM_JSON].layers["layer-mid-saeule"];
  };
  assert.deepEqual(codes(change), ["room.layer-missing", "room.unknown-layer", "room.layer-unmapped"]);
});
