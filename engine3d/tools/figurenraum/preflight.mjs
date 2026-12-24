// Was vor dem Start des Figurenraums da sein muss, in Worten für Leute, die nicht programmieren. Benutzt nur, was auch altes Node
// kennt: Sonst käme statt der Meldung ein Absturz.
import fs from "node:fs";
import path from "node:path";

const numbers = (version) => version.replace(/^\D*/, "").split(".").map(Number);
export function isOlder(version, than) {
  const a = numbers(version), b = numbers(than), at = [0, 1, 2].find((i) => (a[i] || 0) !== (b[i] || 0));
  return at !== undefined && (a[at] || 0) < (b[at] || 0);
}

const readJson = (file) => { try { return JSON.parse(fs.readFileSync(file, "utf8")); } catch { return undefined; } };

/** Pakete, die fehlen oder nicht in der verlangten Fassung daliegen, etwa nach einem `git pull` */
export function missingPackages(root) {
  const { dependencies, devDependencies } = readJson(path.join(root, "package.json")) || {}, wanted = { ...dependencies, ...devDependencies };
  const installed = (name) => [root, path.join(root, "..")].map((dir) => readJson(path.join(dir, "node_modules", name, "package.json"))).find(Boolean);
  return Object.keys(wanted).filter((name) => { const found = installed(name); return !found || found.version !== wanted[name]; });
}

const POINTER = "version https://git-lfs";
function isPointer(file) {
  const start = Buffer.alloc(POINTER.length), handle = fs.openSync(file, "r");
  try { fs.readSync(handle, start, 0, start.length, 0); } finally { fs.closeSync(handle); }
  return start.toString() === POINTER;
}
/** Lichtdateien, von denen Git nur den Verweis geholt hat */
export function missingLight(root) {
  const folder = path.join(root, "assets-out/licht");
  return fs.existsSync(folder) ? fs.readdirSync(folder).filter((f) => f.endsWith(".bin") && isPointer(path.join(folder, f))) : [];
}

const AGAIN = "Danach noch einmal: npm run figurenraum";

function nodeAdvice(root, version) {
  const { engines = {} } = readJson(path.join(root, "package.json")) || {}, least = numbers(engines.node || "0").join(".");
  return isOlder(version, least) ? `Dein Node ist zu alt: ${version}, gebraucht wird ${least} oder neuer.\nLade die aktuelle LTS-Fassung von https://nodejs.org, installiere sie und öffne danach ein neues Fenster.` : undefined;
}
function packageAdvice(root) {
  const lost = missingPackages(root);
  return lost.length ? `Es fehlen Pakete, oder sie sind veraltet (${lost.slice(0, 3).join(", ")}${lost.length > 3 ? " …" : ""}).\nFühre im Ordner ${path.resolve(root, "..")} aus:\n\n  npm ci\n\n${AGAIN}` : undefined;
}
function lightAdvice(root) {
  const lost = missingLight(root);
  return lost.length ? `Das Licht der Räume fehlt (${lost.join(", ")}). Es kommt über Git LFS.\nInstalliere Git LFS von https://git-lfs.com, falls du es noch nicht hast. Führe dann im Ordner ${path.resolve(root, "..")} aus:\n\n  git lfs install\n  git lfs pull\n\n${AGAIN}\nOhne das Licht starten, die Räume sehen dann anders aus als im Spiel: npm run figurenraum -- --ohne-licht` : undefined;
}

/** Erste Hürde als Text oder `undefined`. `light: false` startet auch ohne Lichtdateien. */
export const obstacle = (root, { version = process.versions.node, light = true } = {}) => nodeAdvice(root, version) || packageAdvice(root) || (light ? lightAdvice(root) : undefined);
