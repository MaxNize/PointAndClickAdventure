import path from "node:path";
import { packageDir } from "../../lib/alias.mjs";
import { cacheFile, lintCacheName } from "../cache.mjs";
import { asResult, runNode } from "../exec.mjs";

/** Zwischenspeicher je Datei. Das geht nur, solange keine Regel über Dateigrenzen schaut (Regeln mit Typen), cache.test.mjs prüft das. */
const cacheArgs = (file) => (file ? ["--cache", "--cache-strategy", "content", "--cache-location", file] : []);

export default {
  name: "eslint", order: 20,
  run: async ({ root, env }) => asResult(await runNode(root, [path.join(packageDir("eslint"), "bin/eslint.js"), ".", "--max-warnings", "0", ...cacheArgs(cacheFile(root, lintCacheName(root), env))])),
};
