import assert from "node:assert/strict";
import fs from "node:fs";
import { registerHooks } from "node:module";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import type { Occasion, Picture } from "./occasion.ts";

// Ein Bild als Modul ist wie bei Vite seine Adresse, hier der Pfad der Datei.
registerHooks({ load: (url, context, next) => (url.endsWith(".avif") ? { format: "module", shortCircuit: true, source: `export default ${JSON.stringify(fileURLToPath(url))}` } : next(url, context)) });
const FOLDER = fileURLToPath(new URL("./bilder/", import.meta.url)), KB = 1024;
const occasions: [string, Occasion][] = [["Start", (await import("./start.ts")).START], ["Kapitel 1", (await import("../../kapitel1/loading.ts")).CHAPTER_1]];
const filesOf = ({ dark, lit, front }: Picture) => [dark, lit, ...(front ? [front] : [])], size = (files: string[]) => files.reduce((sum, f) => sum + fs.statSync(f).size, 0) / KB;

test("FA-E-40: Das erste Bild jedes Ladens wiegt mit allen Ebenen höchstens 350 KB, alle Bilder zusammen 1,5 MB", () => {
  for (const [name, { pictures }] of occasions) assert.ok(size(filesOf(pictures[0]!)) <= 350, `${name}: ${size(filesOf(pictures[0]!)).toFixed(0)} KB`);
  const all = size(fs.readdirSync(FOLDER).map((f) => path.join(FOLDER, f)));
  assert.ok(all <= 1536, `${all.toFixed(0)} KB`);
});

test("FA-E-40: Jede Bilddatei wird benutzt, und jeder Raum hat eine dunkle und eine helle Aufnahme von sich selbst", () => {
  const pictures = occasions.flatMap(([, o]) => o.pictures), room = (f: string) => path.basename(f).replace(/-(dunkel|hell|vorn)\.avif$/, "");
  assert.deepEqual(pictures.flatMap(filesOf).map((f) => path.basename(f)).sort(), fs.readdirSync(FOLDER).sort());
  for (const p of pictures) assert.deepEqual([...new Set(filesOf(p).map(room))], [room(p.dark)]);
});
