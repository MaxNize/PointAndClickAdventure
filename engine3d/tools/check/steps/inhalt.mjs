// Inhalt der Spiele neben der Demo: die Prüfung des Kerns, der Lösungsweg, die Figuren gegen ihre Quelle und eigene Dateien
// neben dem Vorrat (Figuren und ihr dunkles Aussehen). Fehlende Zeichnungen ersetzt loadGame. Die Demo prüfen die Tests unter tools/content3d.
import { clockWarnings } from "../../../../src/engine/core/content/clockChecks.ts";
import { playWalkthrough, WALKTHROUGH_FILE } from "../../../../tools/content/demoPlay.mjs";
import { loadGame } from "../../../src/world/loadGame.ts";
import { gameDirs, GAMES } from "../../lib/games.mjs";
import { ownStock, stockErrors } from "../stockFiles.mjs";
import { staleErrors } from "../../spielfiguren.mjs";

const line = (e) => `${e.message} (${e.code})`;

/** Spielt den Lösungsweg durch. Jedes Fehlerereignis zählt: Der vorgesehene Weg soll keines auslösen. */
function play(files) {
  const walkthrough = files[WALKTHROUGH_FILE];
  if (walkthrough === undefined) return { errors: [], warnings: [`${WALKTHROUGH_FILE} fehlt noch. Ohne ihn weiß niemand, ob das Spiel lösbar ist (walkthrough.missing)`], info: "noch kein Lösungsweg" };
  const { failure, errors } = playWalkthrough(files, walkthrough);
  return { errors: [...errors, ...(failure ? [failure] : [])].map((e) => `${WALKTHROUGH_FILE}: ${line(e)}`), warnings: [], info: `Lösungsweg mit ${walkthrough?.steps?.length ?? 0} Schritten` };
}

function checkGame(root, game) {
  const { files, content, errors, world } = loadGame(game, root), own = ownStock(world.files, root, game.world);
  const broken = [...errors.map((e) => `${e.file}: ${line(e)}`), ...staleErrors(root, game), ...stockErrors(own)];
  // Mit kaputtem Inhalt nennt der Lösungsweg nur Folgefehler.
  const way = errors.length ? { errors: [], warnings: [], info: "Lösungsweg nicht gespielt" } : play(files);
  return { errors: [...broken, ...way.errors], warnings: [...clockWarnings(content).map((w) => `${w.file}: ${line(w)}`), ...way.warnings], info: `${content.rooms.size} Räume, ${content.characters.size} Figuren, ${way.info}` };
}

export default {
  name: "inhalt", order: 35,
  run({ root }) {
    const errors = [], warnings = [], info = [], there = new Map(gameDirs(root).map((g) => [g.id, g]));
    for (const id of Object.keys(GAMES).filter((g) => g !== "demo")) {
      const game = there.get(id);
      if (!game) { info.push(`${id}: übersprungen (Ordner fehlt)`); continue; }
      const found = checkGame(root, game);
      errors.push(...found.errors.map((e) => `${id}: ${e}`));
      warnings.push(...found.warnings.map((w) => `${id}: ${w}`));
      info.push(`${id}: ${found.info}`);
    }
    return { errors, warnings, info: info.join(" | ") };
  },
};
