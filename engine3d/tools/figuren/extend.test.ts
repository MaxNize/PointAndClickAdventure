// Eine gelieferte Figur mit eigenen Clips und Teilen: Neue Lieferungen laufen mit ihnen durch Import, Bericht und Figurenraum.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, test } from "node:test";
import type { Files } from "../../assets-src/kit/import/delivery.ts";
import { messageFor } from "../../src/figurenraum/lieferungTexte.ts";
import { inspect } from "../figurenraum/inspect.ts";
import { ROOT } from "../lib/alias.mjs";
import { adopt } from "./adopt.ts";
import { readSource } from "./stale.ts";

const ID = "domus-lignum-hausmeister", GLB = `${ID}.glb`, files = readSource(ID, path.join(ROOT, "assets-src", ID, "quelle"));
/** Der Hausmeister hat im neuen Stil ein eigenes `index.ts`. Hier steht er wie jede andere erweiterte Figur mit der einen Zeile da: ein
 *  Abbild des Projekts aus Verweisen, in dem nur diese Datei anders ist. Lieferung, Mopp und Angaben sind die echten. */
function extendedProject(): string {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "projekt-")), own = path.join("assets-src", ID);
  const mirror = (dir: string, skip: string) => { fs.mkdirSync(path.join(root, dir), { recursive: true }); for (const name of fs.readdirSync(path.join(ROOT, dir))) if (name !== skip) fs.symlinkSync(path.join(ROOT, dir, name), path.join(root, dir, name)); };
  mirror("", "assets-src"); mirror("assets-src", ID); mirror(own, "index.ts");
  fs.writeFileSync(path.join(root, own, "index.ts"), `import { importedFigure } from "../kit/import/figure.ts";\nimport { withMop } from "./mopp.ts";\n\nexport default await importedFigure("${ID}", { extend: withMop });\n`);
  return root;
}
const PROJECT = extendedProject();
after(() => fs.rmSync(PROJECT, { recursive: true, force: true }));
/** Lieferung, in der ein Name im Modell gegen einen gleich langen getauscht ist */
const renamed = (from: string, to: string): Files => {
  const text = Buffer.from(files[GLB]!).toString("latin1");
  assert.ok(text.includes(`"${from}"`), from);
  return { ...files, [GLB]: Buffer.from(text.replaceAll(`"${from}"`, `"${to}"`), "latin1") };
};

/** Wie der Figurenraum: gegen das Projekt, geschrieben wird nur in einen Ordner auf Zeit. */
async function seen(sent: Files) {
  const box = fs.mkdtempSync(path.join(os.tmpdir(), "lieferung-")), folder = path.join(box, "lieferung", ID);
  try {
    fs.mkdirSync(folder, { recursive: true });
    for (const [name, data] of Object.entries(sent)) fs.writeFileSync(path.join(folder, name), data);
    return await inspect(PROJECT, box, { id: ID, errors: [], warnings: [], hints: [] });
  } finally { fs.rmSync(box, { recursive: true, force: true }); }
}

test("FA-E-35: Die unveränderte Lieferung einer erweiterten Figur ist nicht rot und schreibt nichts", async () => {
  const { state, writes, plan } = await adopt(PROJECT, ID, files, "01.01.2027");
  assert.deepEqual([state, [...writes.keys()]], ["gleich", []]);
  assert.ok(plan.source.clips.some((c) => c.name === "wischen"));
  const { light, errors, spec } = await seen(files);
  assert.deepEqual([errors, spec?.id], [[], ID]);
  assert.notEqual(light, "rot");
});

test("FA-E-35: Fehlt einer neuen Lieferung, was die eigenen Clips brauchen, fällt es vor dem Schreiben auf, und der Figurenraum zeigt sie ohne", async () => {
  const less = renamed("thumb_l_0", "daume_l_0");
  await assert.rejects(adopt(PROJECT, ID, less, "01.01.2027"), /^Error: figure\.stage-bone: kein Gelenk „thumb_l_0“/);
  await assert.rejects(adopt(PROJECT, ID, renamed("idle", "idlo"), "01.01.2027"), /^Error: figure\.clip-missing: .*„idle“/);
  const { light, errors, spec } = await seen(less);
  assert.deepEqual([light, spec?.id, errors.length], ["rot", ID, 1], errors.join("\n"));
  assert.match(messageFor(errors[0]!).text, /^Das Spiel baut für diese Figur eigene Bewegungen/);
});

test("FA-E-35: Eine neue Lieferung nennt nur ihre eigenen Änderungen, nicht die Teile und Clips aus dem Projekt", async () => {
  const materials = JSON.parse(Buffer.from(files["materialien.json"]!).toString()) as Record<string, { color: string }>;
  materials.reisig!.color = "#123456";
  const { state, changes, writes } = await adopt(PROJECT, ID, { ...files, "materialien.json": Buffer.from(JSON.stringify(materials)) }, "01.01.2027");
  assert.deepEqual([state, changes.length], ["geändert", 1], changes.join("\n"));
  assert.match(changes[0]!, /Farbe reisig/);
  assert.deepEqual([...writes.keys()].filter((f) => !f.includes("/quelle/")), []);
});
