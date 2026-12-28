// Zeichnet Schriftzug, Zeichen und Menüwörter neu: node tools/brand/build.mjs. Schreibt nach src/hauptspiel/brand/.
// `--pruefen` schreibt nichts und meldet, wenn eine Datei nicht zu den Buchstaben passt.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { facets, FINE } from "./facets.mjs";
import { letter } from "./set.mjs";
import { styles } from "./styles.mjs";
import { curves, drawn, file, flank, gilded } from "./svg.mjs";

const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../src/hauptspiel/brand");
const NAME = "MEMENTO AURI", WORDS = ["NEUES SPIEL", "FORTSETZEN", "EINSTELLUNGEN", "MITWIRKENDE", "GRAFIK", "TON", "ZURÜCK", "BEGINNEN", "NEU BEGINNEN", "ABBRECHEN", "WEITERSPIELEN", "SPEICHERN", "LADEN", "ZUM HAUPTMENÜ", "ÜBERSCHREIBEN"];
const HEAD = "// Erzeugt von tools/brand/build.mjs, nicht von Hand ändern.\n";

/** Das Zeichen: das O des Namens allein, kräftiger, damit es auch 16 Bildpunkte trägt */
function sign(style) {
  const at = 400, place = ([x, y]) => [x + at, at + 350 - y], shapes = letter(style, "O");
  return { d: curves(shapes, place), letters: [{ faces: facets(shapes, FINE).map((f) => [Math.round((f.turn * 180) / Math.PI + 360) % 360, flank(f.points, place)]) }] };
}
function plates() {
  const name = drawn(styles.majuskel, NAME, { faces: FINE }), flat = name.letters.map((l) => l.d).join(""), o = sign(styles.zeichen);
  const words = Object.fromEntries(WORDS.map((w) => { const q = drawn(styles.menue, w, { fine: Math.round }); return [w, { width: q.width, height: q.height, base: q.base, d: q.letters.map((l) => l.d).join("") }]; }));
  return {
    "wordmark.ts": `${HEAD}export const WORDMARK = ${JSON.stringify(name)} as const;\n`,
    "words.ts": `${HEAD}export const WORDS = ${JSON.stringify(words)} as const;\n`,
    "memento-auri.svg": file(name.width, name.height, `<path fill="currentColor" d="${flat}"/>`),
    "memento-auri-gold.svg": file(name.width, name.height, gilded(flat, name.letters)),
    "zeichen.svg": file(800, 800, `<path fill="#1b1026" d="M0 170C0 60 60 0 170 0L630 0C740 0 800 60 800 170L800 630C800 740 740 800 630 800L170 800C60 800 0 740 0 630Z"/>${gilded(o.d, o.letters)}`),
  };
}
const check = process.argv.includes("--pruefen"), stale = [];
for (const [name, text] of Object.entries(plates())) {
  const to = path.join(OUT, name);
  if (check) { if (!fs.existsSync(to) || fs.readFileSync(to, "utf8") !== text) stale.push(name); } else { fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(to, text); }
}
if (stale.length) { console.error(`brand.stale: ${stale.join(", ")} passen nicht zu tools/brand. Neu zeichnen: node tools/brand/build.mjs`); process.exitCode = 1; }
