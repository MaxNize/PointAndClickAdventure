// Gate (EP-01): Jede versionierte Datei mit `filter=lfs` steht im Git-Index als LFS-Zeiger, sonst `ci.lfs_not_pointer`.
// Ohne eingerichtetes Git LFS nimmt `git add` die Datei selbst auf, und sie bleibt für immer in der History.
// Geprüft wird nur der Index, auch die .gitattributes daraus. Git LFS muss nicht installiert sein.
import { execFileSync } from "node:child_process";
import { runIfMain, finding } from "../check/docs/lib.mjs";

const ZEIGER = /^version https:\/\/git-lfs\.github\.com\/spec\/v1\n(?:ext-\d-.+\n)*oid sha256:[0-9a-f]{64}\nsize \d+\n$/;
const MAX_ZEIGER = 1024; // Grenze der LFS-Spezifikation. Größeres wird gar nicht erst gelesen

export const istZeiger = (text) => text === "" || ZEIGER.test(text); // leere Dateien speichert Git LFS leer

export function pruefeLfs(root) {
  const git = (args, input = "") => execFileSync("git", args, { cwd: root, encoding: "utf8", input, maxBuffer: 1 << 26 });
  // Nur normale Dateien (Modus 100…): Auf symbolische Links und Submodule wendet Git keine Filter an.
  const oids = new Map([...git(["ls-files", "-s", "-z"]).matchAll(/100\d{3} ([0-9a-f]+) \d\t([^\0]+)\0/g)].map((m) => [m[2], m[1]]));
  const felder = git(["check-attr", "--cached", "--stdin", "-z", "filter"], [...oids.keys()].join("\0")).split("\0"); // Pfad, "filter", Wert
  const lfs = [...oids.keys()].filter((_, i) => felder[3 * i + 2] === "lfs");
  const inhalt = (oid) => (Number(git(["cat-file", "-s", oid])) < MAX_ZEIGER ? git(["cat-file", "blob", oid]) : null);
  return lfs.filter((f) => !istZeiger(inhalt(oids.get(f)) ?? "zu groß"))
    .map((f) => finding("ci.lfs_not_pointer", f, 0, `liegt selbst im Git-Index statt als LFS-Zeiger. \`git lfs install\`, dann \`git add --renormalize -- "${f}"\``));
}

runIfMain(import.meta.url, pruefeLfs);
