// Figuren nach Vertrag: Gelenke, Clips mit Länge, Schrittlänge, Fußgleiten, Breite in Ruhe, Umriss gegen das SVG.
// Geprüft wird jede Datei in world3d/figuren/. Die Assets sind da schon gebaut (Schritt `assets`).
import fs from "node:fs";
import path from "node:path";
import { readChanges } from "../../../assets-src/kit/import/delivery.ts";
import { figureSchema } from "../../../src/world/characterRig.ts";
import { nightLookSchema } from "../../../src/world/nightLook.ts";
import { checkFigure } from "../figureRules.ts";

export default {
  name: "figuren", order: 60,
  async run({ root }) {
    const dir = path.join(root, "world3d/figuren"), errors = [], warnings = [], info = [];
    const look = nightLookSchema.safeParse(JSON.parse(fs.readFileSync(path.join(root, "world3d/figurenlook/stufen.json"), "utf8")));
    if (!look.success) errors.push(`world3d/figurenlook/stufen.json: ${look.error.issues.map((i) => `${i.path.join(".")} ${i.message}`).join("; ")}`);
    for (const file of fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith(".json")) : []) {
      const parsed = figureSchema.safeParse(JSON.parse(fs.readFileSync(path.join(dir, file), "utf8")));
      if (!parsed.success) { errors.push(`world3d/figuren/${file}: ${parsed.error.issues.map((i) => `${i.path.join(".")} ${i.message}`).join("; ")}`); continue; }
      const { id } = parsed.data, glb = path.join(root, `assets-out/${id}.glb`);
      if (`${id}.json` !== file) errors.push(`world3d/figuren/${file}: id „${id}“ passt nicht zum Dateinamen`);
      if (!fs.existsSync(glb)) { warnings.push(`${id}: Asset ist noch nicht gebaut`); continue; }
      // Geliefert ist, was einen Steckbrief hat. `inhalt/` allein sagt es nicht, das darf auch eine eigene Figur haben.
      const delivered = fs.existsSync(path.join(root, `assets-src/${id}/quelle/steckbrief.json`));
      const animations = JSON.parse(fs.readFileSync(path.join(root, delivered ? `assets-src/${id}/inhalt/animations.json` : `content3d/characters/${id}/animations.json`), "utf8"));
      const byHand = path.join(root, `assets-src/${id}/anpassung.json`), changes = readChanges(fs.existsSync(byHand) ? fs.readFileSync(byHand) : undefined);
      const found = await checkFigure(fs.readFileSync(glb), parsed.data, animations, { delivered, changes });
      warnings.push(...found.warnings.map((w) => `${id}: ${w}`));
      errors.push(...found.errors.map((e) => `${id}: ${e}`));
      info.push(`${id}: ${found.info}`);
    }
    return { errors, warnings, info: info.join(" | ") };
  },
};
