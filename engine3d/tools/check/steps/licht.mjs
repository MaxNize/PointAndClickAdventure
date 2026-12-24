// Passt das gebackene Licht zu Assets, Lampen und Rechenschritt? Die Dateien liegen im Git (assets-out/licht). Wer etwas ändert,
// wovon das Licht abhängt, rechnet den Raum neu und committet beides zusammen. Sonst zeigte das Spiel altes Licht.
// Codes und Regeln: docs/vertrag/licht.md.
import fs from "node:fs";
import path from "node:path";
import { bakedKey, DRAFT_RAYS, lightKey } from "../../licht/key.mjs";

/** Richtwert je Raum in MB. Darüber kommt ein Hinweis, kein Fehler: Es zählt, was der Spieler insgesamt lädt. */
const ROOMY = 10;

export default {
  name: "licht", order: 45,
  async run({ root }) {
    const dir = path.join(root, "world3d"), out = path.join(root, "assets-out/licht"), rooms = fs.readdirSync(dir).filter((r) => fs.existsSync(path.join(dir, r, "lights.json")));
    const problem = (room) => {
      const key = bakedKey(room, out);
      if (!key) return ["light.missing", "Lichtdatei fehlt oder ist nicht lesbar"];
      if (key === lightKey(room, { root })) return undefined;
      return key === lightKey(room, { root, rays: DRAFT_RAYS }) ? ["light.draft", "Lichtdatei ist ein Entwurf"] : ["light.stale", "Lichtdatei ist veraltet"];
    };
    const errors = rooms.flatMap((room) => { const found = problem(room); return found ? [`${room}: ${found[1]}. Neu rechnen mit: npm run licht -- ${room} (${found[0]})`] : []; });
    const large = rooms.flatMap((room) => { const file = path.join(out, `${room}.bin`), mb = fs.existsSync(file) ? fs.statSync(file).size / 1e6 : 0; return mb > ROOMY ? [`${room} ${mb.toFixed(1)} MB`] : []; });
    return { errors, info: `${rooms.length - errors.length} von ${rooms.length} Räumen aktuell${large.length ? `, über dem Richtwert von ${ROOMY} MB: ${large.join(", ")} (light.large)` : ""}` };
  },
};
