// Gemeinsamer Vorrat aller Worktrees eines Rechners: fertige Ergebnisse unter ihrem Fingerabdruck. Er liegt im Cache-Ordner des
// Nutzers. `ENGINE3D_STORE=<ordner>` legt ihn woandershin, `ENGINE3D_STORE=aus` schaltet alles Gemerkte ab. In der CI ist er immer aus.
// Aufbau: `stand/<art>/<schlüssel>.json` ist ein Eintrag, `inhalt/<sha256>` eine Datei dazu. Gleiche Dateien liegen nur einmal da.
import { createHash, randomUUID } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const DAY = 24 * 60 * 60 * 1000;
/** So lange bleibt liegen, was niemand benutzt. */
export const KEEP_DAYS = 14;

/** Darf auf diesem Rechner etwas gemerkt werden? */
export const mayRemember = (env = process.env) => !env.CI && env.ENGINE3D_STORE !== "aus";

function cacheDir(env, platform) {
  if (platform === "win32") return env.LOCALAPPDATA ?? path.join(os.homedir(), "AppData/Local");
  return platform === "darwin" ? path.join(os.homedir(), "Library/Caches") : env.XDG_CACHE_HOME || path.join(os.homedir(), ".cache");
}

/** Der eigene Unterordner schützt fremde Dateien vor dem Aufräumen, falls jemand einen benutzten Ordner nennt. */
export const storeDir = (env = process.env, platform = process.platform) => path.join(env.ENGINE3D_STORE || cacheDir(env, platform), "engine3d-vorrat");

const sha = (bytes) => createHash("sha256").update(bytes).digest("hex");

/** Erst daneben schreiben, dann umbenennen: So sieht niemand eine halbe Datei, auch nicht bei zwei Läufen zugleich. */
function write(file, bytes) {
  const part = `${file}.${randomUUID()}.neu`;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  try { fs.writeFileSync(part, bytes); fs.renameSync(part, file); } finally { fs.rmSync(part, { force: true }); }
}

const readIf = (file) => { try { return fs.readFileSync(file); } catch { return undefined; } };
const touch = (file) => { const now = new Date(); fs.utimesSync(file, now, now); };

export function createStore(dir) {
  const noteFile = (kind, key) => path.join(dir, "stand", kind, `${key}.json`), blobFile = (sum) => path.join(dir, "inhalt", sum);
  return {
    /** `{ note, bytes? }` oder `undefined`. Fehlt etwas oder passt die Prüfsumme nicht, gilt der Eintrag als nicht vorhanden. */
    take(kind, key) {
      try {
        const file = noteFile(kind, key), { note, sum } = JSON.parse(fs.readFileSync(file, "utf8")), bytes = sum && fs.readFileSync(blobFile(sum));
        if (note === undefined || (sum && sha(bytes) !== sum)) return undefined;
        for (const used of [file, ...(sum ? [blobFile(sum)] : [])]) touch(used);
        return { note, bytes };
      } catch { return undefined; }
    },
    /** Legt einen Eintrag ab. Ein voller oder gesperrter Ordner darf keinen Lauf rot machen: Dann gibt es `false`. */
    keep(kind, key, note, bytes) {
      try {
        const sum = bytes && sha(bytes), there = sum && readIf(blobFile(sum));
        if (there && sha(there) === sum) touch(blobFile(sum));
        else if (sum) write(blobFile(sum), bytes);
        write(noteFile(kind, key), `${JSON.stringify({ note, sum })}\n`);
        return true;
      } catch { return false; }
    },
    /** Löscht, was seit `days` Tagen niemand benutzt hat. */
    sweep(days = KEEP_DAYS, now = Date.now()) {
      if (!fs.existsSync(dir)) return 0;
      const old = fs.readdirSync(dir, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => path.join(e.parentPath, e.name)).filter((f) => (fs.statSync(f, { throwIfNoEntry: false })?.mtimeMs ?? now) < now - days * DAY);
      for (const file of old) try { fs.rmSync(file, { force: true }); } catch { /* räumt der nächste Lauf weg */ }
      return old.length;
    },
  };
}

/** Der Vorrat dieses Rechners, `undefined`, wenn nichts gemerkt werden darf */
export const openStore = (env = process.env) => (mayRemember(env) ? createStore(storeDir(env)) : undefined);
