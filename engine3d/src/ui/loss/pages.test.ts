import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

const root = new URL("../../../", import.meta.url), read = (path: string) => fs.readFileSync(new URL(path, root), "utf8");
/** Die Hörproben zeichnen nichts mit der Grafikkarte. */
const WITHOUT_GRAPHICS = ["klang.html"];

test("FA-E-33: Jede Seite mit Grafik zeigt die Meldung, wenn die Grafikkarte wegfällt", () => {
  const silent = fs.readdirSync(root).filter((file) => file.endsWith(".html") && !WITHOUT_GRAPHICS.includes(file))
    .filter((file) => !/\bmountDeviceLost\(\)|<DeviceLost /.test(read(/src="\/(src\/[^"]+)"/.exec(read(file))![1]!)));
  assert.deepEqual(silent, []);
});
