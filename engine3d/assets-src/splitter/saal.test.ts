import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

const read = (name: string) => JSON.parse(fs.readFileSync(new URL(`../../hauptspiel/world3d/pruefungssaal/${name}.json`, import.meta.url), "utf8"));
type Drive = { do: string; node?: string; light?: string; on?: number; off?: number };

test("FA-E-33: Der Splitter erscheint erst mit seinem Zustand, sein Licht geht mit an, die Fläschchen treten zurück", () => {
  const { gives: { splitter }, signals } = read("szenen"), lights = read("lights").lights, drives = signals.splitterschein.drives as Drive[];
  assert.ok(!read("base").assets.some((a: { id: string }) => a.id === "splitter"), "im Raum aufgestellt stünde er von Anfang an da");
  assert.deepEqual([splitter.asset, splitter.held, splitter.stowed], ["splitter", { flag: "splitter.gereicht" }, { flag: "tag.abend" }]);
  assert.deepEqual(signals.splitterschein.when, { all: [splitter.held, { not: splitter.stowed }] }, "sein Licht brennt genau, solange man ihn sieht");
  assert.ok(lights.splitterschein.carried === "splitter" && drives.some((d) => d.light === "splitterschein"));
  // Ihr gewöhnliches Leuchten gehört einem eigenen Signal, das in dieser Zeit ruht.
  for (const id of ["klaerwasser", "bindeleim"]) {
    const node = `pivot:${id}-trank`, dim = drives.find((d) => d.node === node)!, usual = signals[`${id}-leuchtet`], full = (usual.drives as Drive[]).find((d) => d.node === node)!;
    assert.ok(dim.on! < full.on! && JSON.stringify(usual.when).includes(JSON.stringify({ not: splitter.held })), id);
  }
});
