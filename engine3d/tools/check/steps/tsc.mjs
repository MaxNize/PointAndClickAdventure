import path from "node:path";
import { packageDir } from "../../lib/alias.mjs";
import { cacheFile } from "../cache.mjs";
import { asResult, runNode } from "../exec.mjs";

const cacheArgs = (file) => (file ? ["--incremental", "--tsBuildInfoFile", file] : []);

export default { name: "tsc", order: 10, run: async ({ root, env }) => asResult(await runNode(root, [path.join(packageDir("typescript"), "bin/tsc"), "-p", ".", ...cacheArgs(cacheFile(root, "tsc.tsbuildinfo", env))])) };
