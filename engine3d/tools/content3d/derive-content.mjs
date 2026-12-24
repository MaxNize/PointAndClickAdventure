// `npm run content3d` baut content3d/ neu aus demo, eigene/, overlay.json und grundriss.json, danach die Fassungen in
// spielfigur3d/. Beide Ordner sind eingecheckt, Änderungen stehen so im Diff. Von Hand ändert sie niemand: Die Tests
// vergleichen sie mit einem frischen Lauf.
import fs from "node:fs";
import path from "node:path";
import { ROOT } from "../lib/alias.mjs";
import { compareTrees, DeriveError, deriveContent, readInputs, readTree } from "./derive.mjs";
import { deriveVariants, readVariantSteps } from "./variants.mjs";

function write(name, files) {
  const dir = path.join(ROOT, name), changes = compareTrees(files, readTree(dir));
  fs.rmSync(dir, { recursive: true, force: true });
  for (const [file, text] of files) {
    fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
    fs.writeFileSync(path.join(dir, file), text);
  }
  for (const c of changes) console.log(c);
  console.log(`${name}: ${files.size} Dateien, ${changes.length} geändert`);
}

try {
  const files = deriveContent(readInputs(ROOT)), variants = deriveVariants(files, readVariantSteps(ROOT));
  write("content3d", files);
  write("spielfigur3d", variants);
} catch (e) {
  if (!(e instanceof DeriveError)) throw e;
  console.error(e.message);
  process.exit(1);
}
