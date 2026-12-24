import path from "node:path";
import { packageDir } from "../../lib/alias.mjs";
import { asResult, runNode } from "../exec.mjs";

export default { name: "eslint", order: 20, run: async ({ root }) => asResult(await runNode(root, [path.join(packageDir("eslint"), "bin/eslint.js"), ".", "--max-warnings", "0"])) };
