// Welche Figuren man abbilden kann und wohin die Bilder kommen.
import fs from "node:fs";
import path from "node:path";
import { ROOT } from "../../lib/alias.mjs";
import { GAMES } from "../../lib/games.mjs";

/** Kennungen, die man aufnehmen kann: alle mit Angaben zum Skelett */
export const figureIds = (root = ROOT) => fs.readdirSync(path.join(root, GAMES.demo.world, "figuren")).filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -5)).sort();

/** Was der Aufnahme fehlt, als Satz mit dem Befehl, der es behebt. `undefined`: alles da */
export function missing(ids, root = ROOT) {
  const known = figureIds(root), unknown = ids.find((id) => !known.includes(id));
  if (unknown) return `shots.figure-unknown: Die Figur „${unknown}“ gibt es nicht. Bekannt: ${known.join(", ")}`;
  const unbuilt = ids.filter((id) => !fs.existsSync(path.join(root, "assets-out", `${id}.glb`)));
  return unbuilt.length ? `shots.not-built: Das Modell fehlt noch. Zuerst: npm run assets -- ${unbuilt.join(" ")}` : undefined;
}

/** Freier Name: Blätter werden nie überschrieben. */
export function freeName(dir, name) { let n = 1, file = path.join(dir, `${name}.png`); while (fs.existsSync(file)) file = path.join(dir, `${name}-${++n}.png`); return file; }

/** Eine der Ansichten aus `views`. Ein Tippfehler nennt alle, die es gibt. */
export function knownView(name, views) {
  if (!Object.hasOwn(views, name)) throw new Error(`shots.view-unknown: Die Ansicht „${name}“ gibt es nicht. Es gibt: ${Object.keys(views).join(", ")}`);
  return views[name];
}
