// Alle Tests unter src, tools, assets-src und world3d. Kein Test gefunden ist ein Fehler, sonst wäre ein Tippfehler im Muster grün.
import fs from "node:fs";
import path from "node:path";
import { asResult, runNode } from "../exec.mjs";

const DIRS = ["src", "tools", "assets-src", "world3d"];

export function testFiles(root) {
  return DIRS.filter((d) => fs.existsSync(path.join(root, d)))
    .flatMap((d) => fs.readdirSync(path.join(root, d), { recursive: true }).map((f) => path.join(d, f)))
    .filter((f) => /\.test\.(mjs|ts)$/.test(f));
}

export default {
  name: "test", order: 30,
  async run({ root }) {
    const files = testFiles(root);
    if (!files.length) return { errors: ["keine Testdatei gefunden"] };
    const res = await runNode(root, ["--import", "./tools/lib/alias.mjs", "--test", "--test-reporter=dot", ...files]);
    return { ...asResult(res), info: `${files.length} Dateien` };
  },
};
