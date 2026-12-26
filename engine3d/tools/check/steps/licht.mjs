// Alle Spiele: Passt das gebackene Licht zu Assets, Lampen und Rechenschritt? Die Dateien liegen im Git (assets-out/licht). Wer etwas ändert,
// wovon das Licht abhängt, rechnet den Raum neu und committet beides zusammen. Sonst zeigte das Spiel altes Licht.
// Liegt nur der Verweis von Git LFS da, startet das Spiel nicht: auf dem Rechner ein Fehler. Die CI holt die Dateien nie (Kontingent), dort ist es
// nur eine Angabe. Codes und Regeln: docs/vertrag/licht.md.
import fs from "node:fs";
import path from "node:path";
import { gameDirs } from "../../lib/games.mjs";
import { isPointer } from "../../lib/lightFiles.mjs";
import { bakedKey, DRAFT_RAYS, lightKey } from "../../licht/key.mjs";

/** Richtwert je Raum in MB. Darüber kommt ein Hinweis, kein Fehler: Es zählt, was der Spieler insgesamt lädt. */
const ROOMY = 10;

/** Räume mit `base.json`, `lights.json` und der Ordner ihres Spiels. Ein anderes Spiel als die Demo darf noch ohne Räume sein. */
function litRooms(root, { id, world }) {
  const dir = path.join(root, world);
  if (id !== "demo" && !fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((r) => ["base.json", "lights.json"].every((f) => fs.existsSync(path.join(dir, r, f)))).map((room) => [room, world]);
}

export default {
  name: "licht", order: 45,
  async run({ root, ci = Boolean(process.env.CI) }) {
    const out = path.join(root, "assets-out/licht"), rooms = gameDirs(root).flatMap((game) => litRooms(root, game));
    const problem = (room, world) => {
      const key = bakedKey(room, out);
      if (!key) return ["light.missing", "Lichtdatei fehlt oder ist nicht lesbar"];
      if (key === lightKey(room, { root, world })) return undefined;
      return key === lightKey(room, { root, world, rays: DRAFT_RAYS }) ? ["light.draft", "Lichtdatei ist ein Entwurf"] : ["light.stale", "Lichtdatei ist veraltet"];
    };
    const errors = rooms.flatMap(([room, world]) => { const found = problem(room, world); return found ? [`${room}: ${found[1]}. Neu rechnen mit: npm run licht -- ${room} (${found[0]})`] : []; });
    const pointers = rooms.filter(([room, world]) => !problem(room, world) && isPointer(path.join(out, `${room}.bin`))).map(([room]) => room);
    if (!ci) for (const room of pointers) { const file = `assets-out/licht/${room}.bin`; errors.push(`${room}: ${file} ist nur der Verweis von Git LFS, ohne die Datei startet das Spiel nicht. Holen mit: git lfs checkout ${file}, und wenn sie danach noch fehlt: git lfs pull --include engine3d/${file} (light.pointer)`); }
    const large = rooms.flatMap(([room]) => { const file = path.join(out, `${room}.bin`), mb = fs.existsSync(file) ? fs.statSync(file).size / 1e6 : 0; return mb > ROOMY ? [`${room} ${mb.toFixed(1)} MB`] : []; });
    return { errors, info: `${rooms.length - errors.length} von ${rooms.length} Räumen aktuell${ci && pointers.length ? `, ${pointers.length} davon nur als Verweis von Git LFS` : ""}${large.length ? `, über dem Richtwert von ${ROOMY} MB: ${large.join(", ")} (light.large)` : ""}` };
  },
};
