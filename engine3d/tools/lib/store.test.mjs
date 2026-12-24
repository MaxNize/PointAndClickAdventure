import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { createStore, KEEP_DAYS, mayRemember, openStore, storeDir } from "./store.mjs";

const DAY = 24 * 60 * 60 * 1000;
const inStore = (run) => { const dir = fs.mkdtempSync(path.join(os.tmpdir(), "vorrat-")); try { run(createStore(dir), dir); } finally { fs.rmSync(dir, { recursive: true, force: true }); } };
const filesIn = (dir) => fs.readdirSync(dir, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => path.join(e.parentPath, e.name));

test("FA-E-32: der Vorrat gibt genau das zurück, was unter dem Schlüssel liegt, gleiche Dateien liegen einmal da", () => inStore((store, dir) => {
  const bytes = Buffer.from("glb");
  assert.ok(store.keep("glb", "uhr-1", { id: "uhr" }, bytes) && store.keep("glb", "uhr-2", { id: "uhr" }, bytes));
  assert.deepEqual(store.take("glb", "uhr-1"), { note: { id: "uhr" }, bytes });
  assert.equal(store.take("glb", "uhr-3"), undefined);
  assert.equal(store.take("figuren", "uhr-1"), undefined);
  assert.equal(filesIn(dir).length, 3);
}));

test("FA-E-32: eine beschädigte, vertauschte oder fehlende Datei im Vorrat gilt nicht, der nächste Bau ersetzt sie", () => inStore((store, dir) => {
  const [note, blob] = (store.keep("glb", "uhr-1", { id: "uhr" }, Buffer.from("neu")), [path.join(dir, "stand/glb/uhr-1.json"), filesIn(path.join(dir, "inhalt"))[0]]);
  fs.writeFileSync(blob, "alt");
  assert.equal(store.take("glb", "uhr-1"), undefined);
  store.keep("glb", "uhr-1", { id: "uhr" }, Buffer.from("neu"));
  assert.equal(String(store.take("glb", "uhr-1").bytes), "neu");
  fs.rmSync(blob);
  assert.equal(store.take("glb", "uhr-1"), undefined);
  fs.writeFileSync(note, "{ halb");
  assert.equal(store.take("glb", "uhr-1"), undefined);
}));

test("FA-E-32: aufgeräumt wird nur, was niemand mehr benutzt", () => inStore((store, dir) => {
  for (const key of ["alt", "benutzt"]) store.keep("glb", key, {}, Buffer.from(key));
  const old = new Date(Date.now() - (KEEP_DAYS + 1) * DAY);
  for (const file of filesIn(dir)) fs.utimesSync(file, old, old);
  assert.ok(store.take("glb", "benutzt"));
  assert.equal(store.sweep(), 2);
  assert.ok(store.take("glb", "benutzt"));
  assert.equal(store.take("glb", "alt"), undefined);
}));

test("FA-E-32: das Aufräumen fasst nur an, was der Vorrat selbst angelegt hat, nichts Fremdes und nichts hinter einer Verknüpfung", () => inStore((store, dir) => {
  const away = fs.mkdtempSync(path.join(os.tmpdir(), "fremd-")), old = new Date(Date.now() - 99 * DAY);
  try {
    store.keep("glb", "alt", {}, Buffer.from("alt"));
    const others = [path.join(away, "brief.json"), path.join(dir, "notiz.json"), path.join(dir, "stand/notiz.json"), path.join(dir, "stand/glb/notiz.txt"), path.join(dir, "inhalt/bild.png")];
    for (const file of others) fs.writeFileSync(file, "fremd");
    for (const place of ["stand/link", "link"]) fs.symlinkSync(away, path.join(dir, place), "junction");
    for (const file of filesIn(dir).concat(others)) fs.utimesSync(file, old, old);
    assert.equal(store.sweep(), 2);
    assert.deepEqual(others.filter((file) => !fs.existsSync(file)), []);
    assert.equal(createStore(others[0]).sweep(), 0, "kein Ordner: nichts zu tun, kein Abbruch");
  } finally { fs.rmSync(away, { recursive: true, force: true }); }
}));

test("FA-E-32: in der CI und mit ENGINE3D_STORE=aus wird nichts gemerkt, auch wenn ein Ordner genannt ist", () => {
  for (const env of [{ CI: "true" }, { CI: "1", ENGINE3D_STORE: "ordner" }, { ENGINE3D_STORE: "aus" }]) assert.deepEqual([mayRemember(env), openStore(env)], [false, undefined]);
  assert.ok(openStore({ ENGINE3D_STORE: "ordner" }));
  assert.equal(storeDir({ ENGINE3D_STORE: "ordner" }), path.join("ordner", "engine3d-vorrat"));
  assert.equal(storeDir({ XDG_CACHE_HOME: "/c" }, "linux"), path.join("/c", "engine3d-vorrat"));
  assert.equal(storeDir({ LOCALAPPDATA: "/l" }, "win32"), path.join("/l", "engine3d-vorrat"));
});

test("FA-E-32: ein Ordner, in den sich nicht schreiben lässt, macht keinen Lauf rot", () => inStore((_, dir) => {
  const file = path.join(dir, "datei");
  fs.writeFileSync(file, "");
  assert.equal(createStore(file).keep("glb", "uhr-1", {}, Buffer.from("x")), false);
}));
