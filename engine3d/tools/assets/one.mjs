// Baut genau ein Asset und legt GLB, Bericht und die Liste aller gelesenen Dateien in einen Ordner. Aufgerufen von build.mjs:
// one.mjs <id> <ordner>. Erst build.mjs trägt den Fingerabdruck ein und bringt beides nach assets-out.
import fs from "node:fs";
import path from "node:path";
import { watchReads } from "../lib/watchReads.mjs";

const [id, out] = process.argv.slice(2), watch = watchReads();
const { buildAsset } = await import("../../assets-src/kit/export.ts"), def = (await import(new URL(`../../assets-src/${id}/index.ts`, import.meta.url).href)).default;
if (def?.id !== id) throw new Error(`assets-src/${id}/index.ts muss defineAsset({ id: "${id}", … }) als Vorgabe exportieren`);
const { glb, report } = await buildAsset(def), reads = watch.stop();
fs.writeFileSync(path.join(out, "fertig.glb"), glb);
fs.writeFileSync(path.join(out, "bericht.json"), JSON.stringify({ report, reads }));
