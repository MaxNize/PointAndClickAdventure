// Sucht alle Fehlercodes `<bereich>.<grund>` im Quelltext. Der Test vergleicht sie mit docs/vertrag/fehlercodes.md, fehlercodes-licht.md und fehlercodes-betrieb.md.
import fs from "node:fs";
import path from "node:path";

/** Diese Bereiche gehören dem Kern und stehen in dessen eigener Liste. */
export const CORE = ["command", "content", "cutscene", "dialog", "inventory", "item", "recipe", "room", "svg", "walkthrough"];
const CODE = "[a-z][a-z0-9]*\\.[a-z][a-z0-9]*(?:-[a-z0-9]+)*";
/** Am Anfang einer Meldung: `asset.load-failed: …`, auch eingerückt und hinter „Warnung“ oder „FEHLER“ */
const MESSAGE = new RegExp(`["'\`] *(?:Warnung |FEHLER )?(${CODE}): `, "g");
/** In einem Fund: `code: "room3d.invalid"`. So fällt auch ein neuer Bereich auf. */
const FIELD = new RegExp(`\\bcode: ?"(${CODE})"`, "g");
/** Am Ende einer Meldung: `… (light.stale)` */
const SUFFIX = new RegExp(`\\((${CODE})\\)(?:\\\\n[^"'\`]*)?["'\`]`, "g");
/** Als eigener Text, etwa `add("room3d.door-missing", …)`. Zählt nur in bekannten Bereichen, sonst wäre jedes Flag ein Code. */
const LITERAL = new RegExp(`["'](${CODE})["']`, "g");

/** @returns {string[]} alle Dateien mit Quelltext ab `root` */
export function sources(root, tests = false) {
  return ["src", "tools", "assets-src"].flatMap((dir) => fs.readdirSync(path.join(root, dir), { recursive: true }).map((f) => path.join(root, dir, f)))
    .filter((f) => /\.(ts|tsx|mjs)$/.test(f) && /\.test\.(ts|mjs)$/.test(f) === tests && !f.startsWith(path.join(root, "tools", "vertrag")));
}

/** Spuren in Clips sehen aus wie Codes: `liquid.quaternion` */
const TRACK = /\.(position|quaternion|scale)$/;

/** Codes in einem Text. `areas`: Bereiche aus der Doku. */
export function codesIn(text, areas) {
  const all = [MESSAGE, FIELD, SUFFIX].flatMap((r) => [...text.matchAll(r)].map((m) => m[1]));
  for (const [, code] of text.matchAll(LITERAL)) if (areas.has(code.split(".")[0]) && !TRACK.test(code)) all.push(code);
  return new Set(all.filter((c) => !CORE.includes(c.split(".")[0])));
}
