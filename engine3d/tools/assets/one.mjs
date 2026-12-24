// Baut genau ein Asset und schreibt GLB und Bericht. Aufgerufen von build.mjs.
import fs from "node:fs";
import path from "node:path";
import { buildAsset } from "../../assets-src/kit/export.ts";
import { hashOf, OUT, SOURCES } from "./build.mjs";

const id = process.argv[2], def = (await import(new URL(`file:///${path.join(SOURCES, id, "index.ts").replaceAll("\\", "/")}`).href)).default;
if (def?.id !== id) throw new Error(`assets-src/${id}/index.ts muss defineAsset({ id: "${id}", … }) als Vorgabe exportieren`);
const { glb, report } = await buildAsset(def);
fs.writeFileSync(path.join(OUT, `${id}.glb`), glb);
fs.writeFileSync(path.join(OUT, `${id}.report.json`), `${JSON.stringify({ ...report, hash: hashOf(id) }, null, 1)}\n`);
