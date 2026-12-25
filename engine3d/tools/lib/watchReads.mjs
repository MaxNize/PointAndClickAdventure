// Sieht zu, welche Dateien ein Programm wirklich lädt und liest. So fällt auf, wenn eine Quelle im Fingerabdruck fehlt (sources.mjs).
import fs from "node:fs";
import { registerHooks, syncBuiltinESMExports } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const READS = ["readFile", "readFileSync", "open", "openSync", "openAsBlob", "createReadStream", "exists", "existsSync", "access", "accessSync", "stat", "statSync", "lstat", "lstatSync",
  "readdir", "readdirSync", "opendir", "opendirSync", "readlink", "readlinkSync", "realpath", "realpathSync", "copyFile", "copyFileSync", "cp", "cpSync", "glob", "globSync"];

const pathOf = (target) => (target instanceof URL || String(target).startsWith("file:") ? fileURLToPath(new URL(target)) : path.resolve(String(target)));

/** Ab jetzt zusehen. `stop()` beendet es und gibt die Pfade zurück. Eigene Prozesse und Worker sieht es nicht. */
export function watchReads() {
  const seen = new Set(), undo = [];
  const note = (target) => { if (typeof target === "string" || target instanceof URL || Buffer.isBuffer(target)) seen.add(pathOf(target)); };
  const hook = registerHooks({ load(url, context, next) { if (url.startsWith("file:")) note(url); return next(url, context); } });
  for (const api of [fs, fs.promises]) for (const name of READS) {
    const original = api[name];
    if (typeof original !== "function") continue;
    api[name] = Object.assign(function (target, ...rest) { note(target); return original.call(this, target, ...rest); }, original);
    undo.push(() => { api[name] = original; });
  }
  syncBuiltinESMExports();
  return {
    stop() {
      hook.deregister();
      for (const back of undo.splice(0)) back();
      syncBuiltinESMExports();
      return [...seen];
    },
  };
}

const inside = (file, dir) => { const rel = path.relative(dir, file); return !rel.startsWith("..") && !path.isAbsolute(rel); };

/**
 * Gelesenes, das nicht in `files` steht. Pakete zählen mit ihrer Fassung. In `homes` zählt ohnehin jede Datei, dort darf das Programm
 * auch nach einer fragen, die es nicht gibt: Sobald sie da ist, ändert sie den Fingerabdruck.
 */
export const strangers = (seen, files, ...homes) =>
  seen.filter((file) => !files.has(file) && !/[\\/]node_modules[\\/]/.test(file) && !(homes.some((home) => inside(file, home)) && !fs.statSync(file, { throwIfNoEntry: false })?.isFile()));
