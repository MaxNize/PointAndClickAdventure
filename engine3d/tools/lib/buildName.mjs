// Codestand für Spielstände und Fehlerberichte: kurzer Commit, mit `+`, wenn Dateien geändert sind. Nur das, keine Pfade und keine Namen.
import { execFileSync } from "node:child_process";

/** @param {(args: string[]) => string} git */
export function buildName(git) {
  try {
    const commit = git(["rev-parse", "--short=8", "HEAD"]).trim();
    return git(["status", "--porcelain", "--untracked-files=no"]).trim() ? `${commit}+` : commit;
  } catch { return "unbekannt"; }
}

export const gitIn = (/** @type {string} */ cwd) => (/** @type {string[]} */ args) => execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], windowsHide: true });
