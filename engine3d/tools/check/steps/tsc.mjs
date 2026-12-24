import path from "node:path";
import { packageDir } from "../../lib/alias.mjs";
import { asResult, runNode } from "../exec.mjs";

export default { name: "tsc", order: 10, run: async ({ root }) => asResult(await runNode(root, [path.join(packageDir("typescript"), "bin/tsc"), "-p", "."])) };
