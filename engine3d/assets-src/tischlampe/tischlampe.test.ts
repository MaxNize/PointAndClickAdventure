import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { createKit } from "../kit/index.ts";
import lamp from "./index.ts";

type Drive = { do: string; node?: string; light?: string };
const read = (name: string) => JSON.parse(fs.readFileSync(new URL(`../../hauptspiel/world3d/zimmer/${name}.json`, import.meta.url), "utf8"));

test("FA-E-34: Regina löscht die Tischlampe: Schirm, Flamme und jede Lampe der Schicht hängen am selben Signal", async () => {
  const drives = read("lampe").signals.lampe.drives as Drive[], lights = read("lights").lights as Record<string, { layer?: string }>, root = await lamp.build(createKit("tischlampe").kit);
  const names: string[] = [];
  root.traverse((o) => names.push(o.name));
  for (const d of drives) if (d.node) assert.ok(names.includes(d.node), `Knoten ${d.node} fehlt`);
  const switched = drives.flatMap((d) => d.light ?? []);
  for (const [name, { layer }] of Object.entries(lights)) if (layer === "lampe") assert.ok(switched.includes(name), `${name} bliebe an`);
  assert.ok(switched.includes("saum-lampe"), "der Lichtsaum der Figuren bliebe an");
});
