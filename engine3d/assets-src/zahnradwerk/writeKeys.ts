// Schreibt die Punkte des Gestänges aus layout.ts nach world3d/maschinenraum/dampfmaschine.json:
// node --import ./tools/lib/alias.mjs assets-src/zahnradwerk/writeKeys.ts
import fs from "node:fs";
import { ROOT } from "../../tools/lib/alias.mjs";
import { CYCLES } from "./layout.ts";

const file = `${ROOT}world3d/maschinenraum/dampfmaschine.json`;
let text = fs.readFileSync(file, "utf8");
for (const [name, { node, channel, keys }] of Object.entries(CYCLES)) {
  const line = `    "${name}": { "type": "cycle", "node": "${node}", "phase": "werk", "channel": "${channel}", "keys": [${keys.map(([t, v]) => `[${t}, ${v}]`).join(", ")}] },`;
  const old = new RegExp(`^ {4}"${name}": \\{ "type": "cycle".*$`, "m");
  text = old.test(text) ? text.replace(old, line) : text.replace('  "motions": {\n', `  "motions": {\n${line}\n`);
}
fs.writeFileSync(file, text);
