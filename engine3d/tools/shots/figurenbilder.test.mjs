import assert from "node:assert/strict";
import { test } from "node:test";
import { LOOKS, readAddress } from "../../src/figurenraum/address.ts";
import { checkLook, pictures, startAddress, VIEWS } from "./figurenbilder.mjs";

test("FA-DEV-27: figurenbilder nimmt ohne Angabe jede Ansicht in drei Räumen auf, jede Datei nur einmal", () => {
  const all = pictures("kolben");
  assert.equal(all.length, 3 * Object.keys(VIEWS).length);
  assert.equal(new Set(all.map((p) => p.file)).size, all.length);
  assert.deepEqual(all.map((p) => p.view.room), all.map((p) => p.view.room).toSorted((a, b) => ["studio", "foyer", "werkstatt"].indexOf(a) - ["studio", "foyer", "werkstatt"].indexOf(b)));
});

test("FA-DEV-27: figurenbilder stellt nur bei „paar“ jemanden daneben, nie die Figur selbst", () => {
  assert.deepEqual(pictures("kolben", { raum: "foyer", ansicht: "ganz,paar" }).map((p) => p.view.other), ["", "vita"]);
  assert.notEqual(pictures("vita", { raum: "foyer", ansicht: "paar" })[0].view.other, "vita");
});

test("FA-DEV-27: figurenbilder zeigt eine Bewegung an mehreren Stellen", () => {
  const all = pictures("kolben", { raum: "studio", ansicht: "links", bewegung: "walk", zeiten: "0,0.4" });
  assert.deepEqual(all.map((p) => [p.file, p.view.hold]), [["kolben-studio-links-walk-0.00.png", 0], ["kolben-studio-links-walk-0.40.png", 0.4]]);
  assert.throws(() => pictures("kolben", { ansicht: "oben" }), { message: `shots.view-unknown: Die Ansicht „oben“ gibt es nicht. Es gibt: ${Object.keys(VIEWS).join(", ")}` });
  assert.throws(() => pictures("kolben", { ansicht: "ganz,toString" }), /shots\.view-unknown: Die Ansicht „toString“/);
  assert.throws(() => pictures("kolben", { zeiten: "bald" }), /Sekunden/);
});

test("FA-DEV-27: figurenbilder öffnet die Seite gleich mit dem gewünschten Aussehen und wechselt es danach nicht mehr", () => {
  for (const look of ["fremd", "bekannt"]) {
    const all = pictures("vita", look === "bekannt" ? {} : { aussehen: look });
    assert.equal(readAddress(`?${startAddress(all[0].view).split("?")[1]}`).look, look);
    assert.ok(all.every((p) => p.view.look === look));
  }
});

test("FA-DEV-27: figurenbilder bricht bei einem unbekannten Aussehen ab und nennt alle, die es gibt", () => {
  for (const look of LOOKS) assert.equal(checkLook(look), look);
  for (const wrong of ["quatsch", "", "Fremd"]) {
    assert.throws(() => checkLook(wrong), { message: `shots.look-unknown: Das Aussehen „${wrong}“ gibt es nicht. Es gibt: fremd, angesprochen, bekannt, farbig` });
    assert.throws(() => pictures("vita", { aussehen: wrong }), /shots\.look-unknown/);
  }
});
