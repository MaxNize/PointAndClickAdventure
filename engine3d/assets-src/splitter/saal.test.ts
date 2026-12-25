import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

const read = (name: string) => JSON.parse(fs.readFileSync(new URL(`../../hauptspiel/world3d/pruefungssaal/${name}.json`, import.meta.url), "utf8"));
type Drive = { do: string; node?: string; light?: string; on?: number; off?: number };

test("FA-E-33: Der Splitter erscheint erst mit seinem Zustand, sein Licht geht mit an, die Fläschchen treten zurück", () => {
  const drives = read("licht").parts.splitter.drives as Drive[], lights = read("lights").lights;
  assert.ok(drives.some((d) => d.do === "show" && d.node === "part:splitter"), "ohne `show` stünde er von Anfang an da");
  assert.ok(lights.splitterschein && drives.some((d) => d.light === "splitterschein"));
  for (const id of ["klaerwasser", "bindeleim"]) { const glow = drives.find((d) => d.node === `pivot:${id}-trank`)!; assert.ok(glow.on! < glow.off!, id); }
});
