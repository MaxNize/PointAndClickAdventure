// Abbild des Projekts für Tests des Imports: alles echt, nur steht bei einer Figur die eine erzeugte Zeile in index.ts. Eine Figur im neuen
// Stil hat dort ihren eigenen Code, und der Import lehnt sie zu Recht ab. Die Tests brauchen eine, die noch wie geliefert dasteht.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { ROOT } from "../lib/alias.mjs";

/** Was der Import in index.ts schreibt */
export const importedLine = (id: string): string => `import { importedFigure } from "../kit/import/figure.ts";\n\nexport default await importedFigure("${id}");\n`;

/** Ordner sind Junctions und Dateien Kopien, denn unter Windows braucht ein Verweis auf eine Datei Sonderrechte. */
export function testProject(id: string) {
  const box = fs.mkdtempSync(path.join(os.tmpdir(), "projekt-")), root = path.join(box, "engine3d");
  const link = (from: string, to: string) => fs.symlinkSync(path.resolve(from), to, "junction");
  const mirror = (dir: string, skip: string): void => {
    fs.mkdirSync(path.join(root, dir), { recursive: true });
    for (const name of fs.readdirSync(path.join(ROOT, dir))) {
      const from = path.join(ROOT, dir, name), to = path.join(root, dir, name);
      if (name === skip) continue;
      if (fs.statSync(from).isDirectory()) link(from, to); else fs.copyFileSync(from, to);
    }
  };
  mirror("", "assets-src"); mirror("assets-src", id); mirror(path.join("assets-src", id), "index.ts");
  // Pakete und die 2D-Engine liegen im Projekt eine Ebene höher
  for (const name of ["node_modules", "src"]) link(path.join(ROOT, "..", name), path.join(box, name));
  fs.writeFileSync(path.join(root, "assets-src", id, "index.ts"), importedLine(id));
  /** `npm run figur` im Abbild. Ohne die zwei Schalter löst Node die Verweise auf und landet wieder im echten Projekt. */
  const figur = (...args: string[]) => {
    const { status, stdout, stderr } = spawnSync(process.execPath, ["--preserve-symlinks", "--preserve-symlinks-main", "--import", "./tools/lib/alias.mjs", "tools/figuren/run.ts", ...args], { cwd: root, encoding: "utf8" });
    return { status, text: stdout + stderr };
  };
  return { root, figur, clean: () => fs.rmSync(box, { recursive: true, force: true }) };
}
