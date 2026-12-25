// Pegel der fertigen Mischung je Raum, für Demo und Hauptspiel, gemessen im OfflineAudioContext des Browsers (soundTour.mjs, klang.html).
import { ROOT } from "../../lib/alias.mjs";
import { GAMES } from "../../lib/games.mjs";
import { runNode } from "../exec.mjs";

export default {
  name: "klang", order: 70, browser: true,
  async run() {
    const errors = [], notes = [];
    for (const game of Object.keys(GAMES)) {
      const { code, out } = await runNode(ROOT, ["tools/check/soundTour.mjs", game]), line = out.split("\n").find((l) => l.startsWith("ERGEBNIS "));
      if (!line) { errors.push(`${game}: Die Messung endete mit Code ${code}: ${out.slice(-600)}`); continue; }
      const found = JSON.parse(line.slice(9));
      errors.push(...found.errors); notes.push(...found.notes);
    }
    return { errors, info: notes.join("; ") };
  },
};
