import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { assetIds } from "../assets/build.mjs";
import { ROOT } from "../lib/alias.mjs";
import { GAMES } from "../lib/games.mjs";
import { isOlder, missingLight, missingPackages, obstacle } from "./preflight.mjs";
import { BENCHES, buildMissing } from "./start.mjs";

test("FA-DEV-28: Start nennt zu altes Node, fehlende Pakete und fehlendes Licht, eins nach dem anderen", () => {
  const top = fs.mkdtempSync(path.join(os.tmpdir(), "figurenraum-")), root = path.join(top, "engine3d"), put = (file, text) => { fs.mkdirSync(path.dirname(path.join(top, file)), { recursive: true }); fs.writeFileSync(path.join(top, file), text); };
  try {
    put("engine3d/package.json", JSON.stringify({ engines: { node: ">=22.18.0" }, dependencies: { three: "0.188.0" } }));
    put("engine3d/assets-out/licht/foyer.bin", "version https://git-lfs.github.com/spec/v1\noid sha256:00\n");
    put("engine3d/assets-out/licht/galerie.bin", "echte Daten, länger als der Anfang eines Verweises");
    assert.match(obstacle(root, { version: "20.11.0" }), /zu alt: 20\.11\.0, gebraucht wird 22\.18\.0/);
    assert.match(obstacle(root, { version: "22.18.0" }), /Es fehlen Pakete.*three[^]*npm ci/);
    put("node_modules/three/package.json", JSON.stringify({ version: "0.187.0" }));
    assert.deepEqual(missingPackages(root), ["three"]);
    put("node_modules/three/package.json", JSON.stringify({ version: "0.188.0" }));
    assert.deepEqual(missingLight(root), ["foyer.bin"]);
    assert.match(obstacle(root, { version: "24.0.0" }), /foyer\.bin[^]*git lfs pull/);
    assert.equal(obstacle(root, { version: "24.0.0", light: false }), undefined);
  } finally { fs.rmSync(top, { recursive: true, force: true }); }
  assert.deepEqual([isOlder("22.18.0", "22.18.0"), isOlder("22.9.0", "22.18.0"), isOlder("v23.0.0", "22.18.0")], [false, true, false]);
});

test("FA-DEV-28: Start baut nur Fehlendes, versucht einen Abbruch einmal neu und meldet, was dann noch fehlt", async () => {
  const calls = [], lines = [], fail = (ids, bad) => ids.map((id) => ({ id, ...(bad.includes(id) && { error: "kaputt" }) }));
  const buildAssets = async (ids, { onDone }) => { calls.push(ids); const out = fail(ids, calls.length === 1 ? ["uhr", "tor"] : ["tor"]); out.forEach(onDone); return out; };
  const broken = await buildMissing({ assetIds: () => ["fass", "tor", "uhr", "probe"], isFresh: (id) => id === "fass", buildAssets }, { log: (line) => lines.push(line) });
  assert.deepEqual([calls, broken.map((b) => b.id)], [[["tor", "uhr"], ["uhr", "tor"]].map((ids) => [...ids].sort()), ["tor"]]);
  assert.ok(lines.some((l) => l.includes("1 von 2  uhr")) && lines.some((l) => l.includes("tor ließ sich nicht bauen")));
  assert.deepEqual(await buildMissing({ assetIds: () => ["fass"], isFresh: () => true, buildAssets }), []);
});

test("FA-DEV-28: Kein Raum und keine Figur braucht ein ausgelassenes Asset", () => {
  const all = assetIds(), light = path.join(ROOT, "assets-out/licht"), figures = Object.values(GAMES).map(({ world }) => path.join(ROOT, world, "figuren")).filter((dir) => fs.existsSync(dir)).flatMap((dir) => fs.readdirSync(dir)).map((f) => f.slice(0, -5));
  const used = new Set([...figures, ...fs.readdirSync(light).filter((f) => f.endsWith(".json")).flatMap((f) => Object.keys(JSON.parse(fs.readFileSync(path.join(light, f), "utf8")).hashes))]);
  assert.deepEqual([BENCHES.filter((id) => !all.includes(id)), BENCHES.filter((id) => used.has(id))], [[], []]);
});
