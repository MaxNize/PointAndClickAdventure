// Figuren nach Vertrag: Gelenke, Clips mit Länge, Schrittlänge, Fußgleiten, Breite in Ruhe, Umriss gegen das SVG.
// Geprüft wird jede Datei in world3d/figuren/. Die Assets sind da schon gebaut (Schritt `assets`).
import fs from "node:fs";
import path from "node:path";
import { promisedClips, readChanges, readProfile } from "../../../assets-src/kit/import/delivery.ts";
import { formatIssue } from "../../../src/world/issues.ts";
import { staleImport } from "../../figuren/stale.ts";
import { checkFigure } from "../figureRules.ts";
import { readFigure, stockErrors } from "../stockFiles.mjs";

/** Woran die Figur gemessen wird. `undefined`: Die Kerndaten einer gelieferten Figur fehlen, das hat figure.import-stale schon gemeldet. */
function wanted(root, id, delivered) {
  const own = path.join(root, "assets-src", id), clips = delivered ? path.join(own, "inhalt/animations.json") : path.join(root, `content3d/characters/${id}/animations.json`), byHand = path.join(own, "anpassung.json");
  if (delivered && !fs.existsSync(clips)) return undefined;
  const promised = delivered ? promisedClips(readProfile(fs.readFileSync(path.join(own, "quelle/steckbrief.json")))) : undefined;
  return { animations: JSON.parse(fs.readFileSync(clips, "utf8")), options: { delivered, promised, changes: readChanges(fs.existsSync(byHand) ? fs.readFileSync(byHand) : undefined) } };
}

export default {
  name: "figuren", order: 60,
  async run({ root }) {
    const dir = path.join(root, "world3d/figuren"), errors = [], warnings = [], info = [];
    const look = "world3d/figurenlook/stufen.json";
    errors.push(...stockErrors({ [look]: JSON.parse(fs.readFileSync(path.join(root, look), "utf8")) }));
    for (const file of fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith(".json")) : []) {
      const { data, issues } = readFigure(`world3d/figuren/${file}`, JSON.parse(fs.readFileSync(path.join(dir, file), "utf8")));
      if (!data) { errors.push(...issues.map(formatIssue)); continue; }
      const { id } = data, glb = path.join(root, `assets-out/${id}.glb`);
      // Geliefert ist, was einen Steckbrief hat. `inhalt/` allein sagt es nicht, das darf auch eine eigene Figur haben.
      const delivered = fs.existsSync(path.join(root, `assets-src/${id}/quelle/steckbrief.json`));
      if (delivered) errors.push(...(await staleImport(root, id, data.reach)).map((e) => `${id}: ${e}`));
      if (!fs.existsSync(glb)) { warnings.push(`${id}: Asset ist noch nicht gebaut`); continue; }
      const target = wanted(root, id, delivered);
      if (!target) continue;
      const found = await checkFigure(fs.readFileSync(glb), data, target.animations, target.options);
      warnings.push(...found.warnings.map((w) => `${id}: ${w}`));
      errors.push(...found.errors.map((e) => `${id}: ${e}`));
      info.push(`${id}: ${found.info}`);
    }
    return { errors, warnings, info: info.join(" | ") };
  },
};
