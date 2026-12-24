// Je Regel für die Lampen eines Raums eine fehlerhafte `lights.json`.
import assert from "node:assert/strict";
import test from "node:test";
import type { Light } from "../../world/schema.ts";
import { worlds } from "../../world/testWorld.ts";
import { lightIssues } from "./lightIssues.ts";

type File = Parameters<typeof lightIssues>[1];
const { look } = worlds.get("werkstatt")!;
const nowhere: Light = { type: "point", color: "#ffffff", intensity: 1, bake: "none" }, lamp: Light = { ...nowhere, position: [1, 2, 3] };
const spot: Light = { ...lamp, type: "spot", target: [0, 0, 0], shadow: "static" };
const found = (file: File) => lightIssues("probe", file);

test("FA-E-34: die eingecheckten Räume sind fehlerfrei", () => {
  for (const [id, room] of worlds) assert.deepEqual(lightIssues(id, room), []);
});

test("FA-E-34: jede falsche Angabe hat ihren Code und nennt die Datei", () => {
  const broken: Record<string, File> = {
    "light.look-missing": { lights: {} },
    "light.position-missing": { look, lights: { kerze: nowhere } },
    "light.dim-unknown": { look: { ...look!, dim: { by: "mond", to: 0.5 } }, lights: {} },
    "light.with-unknown": { look, lights: { mond: { ...nowhere, with: "sonne", layer: "nacht" } } },
    "light.seat-unknown": { look, lights: { spot: { ...lamp, type: "spot", target: [0, 0, 0], layer: "spot", seat: "saal" } } },
    "light.shadow-unseated": { look, lights: { lampe: { ...spot, bake: "full" } } },
    "light.slots-full": { look, lights: { eins: spot, zwei: spot, drei: spot } },
  };
  for (const [code, file] of Object.entries(broken)) {
    const issues = found(file);
    assert.ok(issues.some((i) => i.code === code), `${code}: ${JSON.stringify(issues)}`);
    for (const i of issues) assert.deepEqual([i.level, i.file, i.message.includes("light.")], ["error", "world3d/probe/lights.json", false]);
  }
});

test("FA-E-34: ein Fehler ohne Code ist ein Fehler im Programm und bricht ab", () => {
  assert.throws(() => found(null as unknown as File), /reading 'look'/);
});
