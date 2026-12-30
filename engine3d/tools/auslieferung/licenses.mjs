// Die Lizenzen der Bibliotheken verlangen, dass ihr Text mit dem Spiel mitgeht (FA-E-61). Gesammelt wird aus den Abhängigkeiten von
// engine3d, nicht aus Vites `build.license`: Dort fehlt, was in einem Worker steckt, z. B. die Physik.
import fs from "node:fs";
import path from "node:path";
import { packageDir, ROOT } from "../lib/alias.mjs";

export const LICENSES = "lizenzen.txt";
/** Texte für Pakete, die auf npm ohne ihre Lizenzdatei liegen, wörtlich aus deren Repo */
const OWN = path.join(ROOT, "tools/auslieferung/lizenzen");
const readPackage = (dir) => JSON.parse(fs.readFileSync(path.join(dir, "package.json"), "utf8"));

/** Alle Pakete, die das Spiel im Browser braucht, auch die Abhängigkeiten der Abhängigkeiten */
export function shippedPackages(start = Object.keys(readPackage(ROOT).dependencies)) {
  const found = new Set(), open = [...start];
  for (let name = open.pop(); name; name = open.pop()) {
    if (found.has(name)) continue;
    found.add(name);
    open.push(...Object.keys(readPackage(packageDir(name)).dependencies ?? {}));
  }
  return [...found].sort();
}

export function licenseText(name, dir, license) {
  const files = fs.readdirSync(dir).filter((f) => /^(licen[sc]e|notice|copying)/i.test(f)), own = path.join(OWN, `${name.replaceAll("/", "__")}.txt`);
  if (files.length) return files.map((f) => fs.readFileSync(path.join(dir, f), "utf8").trim()).join("\n\n");
  if (fs.existsSync(own)) return fs.readFileSync(own, "utf8").trim();
  // Eine Lizenz, die nur aus ihrer Adresse besteht, z. B. bei GSAP
  if (/https?:\/\//.test(license ?? "")) return license;
  throw new Error(`pages.license-missing: „${name}“ bringt keinen Lizenztext mit. Den Text aus dem Repo des Pakets nach tools/auslieferung/lizenzen/${path.basename(own)} legen`);
}

/** Ein Abschnitt je Paket: Name, Fassung, Lizenz und der ganze Text */
export function licenses(names = shippedPackages()) {
  const parts = names.map((name) => {
    const dir = packageDir(name), { version, license } = readPackage(dir);
    return `${name} ${version} (${license})\n\n${licenseText(name, dir, license)}\n`;
  });
  return `Dieses Spiel enthält die folgenden Bibliotheken.\n\n${parts.map((p) => `${"-".repeat(72)}\n${p}`).join("\n")}`.replaceAll("\r\n", "\n");
}
