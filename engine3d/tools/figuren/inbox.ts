// Findet die Figuren einer Lieferung: Ordner mit Unterordnern oder ZIPs je Figur, der Ordner oder das ZIP einer einzelnen Figur.
import fs from "node:fs";
import path from "node:path";
import { knownFiles, ORIGIN_FILE, sha256, sumsOf, type Files } from "../../assets-src/kit/import/delivery.ts";
import { fail } from "../../assets-src/kit/import/read.ts";
import { readIf } from "./indexFile.ts";
import { readZip } from "./zip.ts";

/** Name der Figur → liest ihre Dateien. */
export type Inbox = ReadonlyMap<string, () => Files>;

const fromFolder = (id: string, dir: string) => (): Files => Object.fromEntries(knownFiles(id).filter((n) => fs.existsSync(path.join(dir, n))).map((n) => [n, fs.readFileSync(path.join(dir, n))]));
/** Aus dem Projekt selbst: Was dort jemand ausgetauscht hat, bekäme sonst neue Summen, als wäre es geliefert. */
const fromProject = (id: string, dir: string) => (): Files => {
  const files = fromFolder(id, dir)(), sums = sumsOf(readIf(path.join(dir, ORIGIN_FILE))?.toString() ?? ""), odd = Object.keys(files).filter((name) => sums.get(name) !== sha256(files[name]));
  return odd.length ? fail("figure.source-changed", `${id}: ${odd.join(", ")} in quelle/ passt nicht zur Summe in ${ORIGIN_FILE}. Ob die Dateien stimmen, weiß nur die Lieferung. Übernimm sie noch einmal: npm run figur -- <ordner|zip>`) : files;
};
const fromZip = (id: string, file: string) => (): Files => readZip(fs.readFileSync(file), knownFiles(id));
const isZip = (name: string) => name.toLowerCase().endsWith(".zip");

export function openInbox(place: string): Inbox {
  if (!fs.existsSync(place)) fail("figure.source-missing", `${place} gibt es nicht`);
  const id = path.basename(place).replace(/\.zip$/i, "");
  if (isZip(place)) return new Map([[id, fromZip(id, place)]]);
  if (fs.existsSync(path.join(place, "figur.json"))) return new Map([[id, fromFolder(id, place)]]);
  // Eine übernommene Figur aus dem Projekt noch einmal: So greift eine geänderte anpassung.json auch ohne die Lieferung
  if (fs.existsSync(path.join(place, "quelle/figur.json"))) return new Map([[id, fromProject(id, path.join(place, "quelle"))]]);
  const found = fs.readdirSync(place, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1)).flatMap((e): [string, () => Files][] => {
    const full = path.join(place, e.name), name = e.name.replace(/\.zip$/i, "");
    if (e.isDirectory()) return [[name, fromFolder(name, full)]];
    return isZip(e.name) ? [[name, fromZip(name, full)]] : [];
  });
  return found.length ? new Map(found) : fail("figure.source-missing", `${place} enthält keine Figur`);
}
