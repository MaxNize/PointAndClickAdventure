// Passt das gebackene Licht zu Assets, Lampen und Rechenschritt? Die Dateien liegen im Git (assets-out/licht). Wer etwas ändert,
// wovon das Licht abhängt, rechnet den Raum neu und committet beides zusammen. Sonst zeigte das Spiel altes Licht.
import fs from "node:fs";
import path from "node:path";
import { bakedKey, lightKey } from "../../licht/key.mjs";

export default {
  name: "licht", order: 45,
  async run({ root }) {
    const dir = path.join(root, "world3d"), rooms = fs.readdirSync(dir).filter((r) => fs.existsSync(path.join(dir, r, "lights.json")));
    const old = rooms.flatMap((r) => { const key = bakedKey(r, path.join(root, "assets-out/licht")); return key === lightKey(r, { root }) ? [] : [`${r}: ${key ? "Lichtdatei ist veraltet oder ein Entwurf" : "Lichtdatei fehlt"}. Neu rechnen mit: npm run licht -- ${r}`]; });
    return { errors: old, info: `${rooms.length - old.length} von ${rooms.length} Räumen aktuell` };
  },
};
