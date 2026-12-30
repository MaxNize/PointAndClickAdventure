import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { ROOT } from "../lib/alias.mjs";
import { licenses, licenseText, shippedPackages } from "./licenses.mjs";

const direct = Object.keys(JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8")).dependencies);

test("FA-E-61: Zu jeder Bibliothek im Spiel geht der Lizenztext mit, auch zu denen im Worker und denen, die ihn auf npm weglassen", () => {
  const names = shippedPackages(), text = licenses();
  for (const name of [...direct, "scheduler", "xmlchars"]) assert.ok(names.includes(name), name);
  for (const name of names) assert.match(text, new RegExp(`^${name} \\d+\\.\\d+\\.\\d+ \\(.+\\)$`, "m"));
  for (const part of text.split(/^-{72}$/m).slice(1)) assert.ok(part.length > 400 || part.includes("https://"), part.slice(0, 80));
  assert.match(text, /Apache License/);
  assert.match(text, /Isaac Z\. Schlueter/);
});

test("FA-E-61: Fehlt ein Lizenztext, bricht die Auslieferung ab und nennt das Paket", () => {
  const empty = fs.mkdtempSync(path.join(os.tmpdir(), "lizenz-"));
  try {
    assert.throws(() => licenseText("ohne", empty, "MIT"), /pages\.license-missing: „ohne“/);
    assert.equal(licenseText("adresse", empty, "siehe https://example.org/lizenz"), "siehe https://example.org/lizenz");
  } finally { fs.rmdirSync(empty); }
});
