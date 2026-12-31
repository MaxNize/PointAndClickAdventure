// Pegel der fertigen Mischung je Raum für jedes Spiel, gemessen im OfflineAudioContext des Browsers (soundTour.mjs, klang.html).
import { ROOT } from "../../lib/alias.mjs";
import { GAMES } from "../../lib/games.mjs";
import { runNode } from "../exec.mjs";

async function tour(game) {
  const { code, out } = await runNode(ROOT, ["--import", "./tools/lib/alias.mjs", "tools/check/soundTour.mjs", game]), line = out.split("\n").find((l) => l.startsWith("ERGEBNIS "));
  return line ? JSON.parse(line.slice(9)) : { errors: [`${game}: Die Messung endete mit Code ${code}: ${out.slice(-600)}`], notes: [] };
}

export default {
  name: "klang", order: 70, browser: true,
  async run() {
    const games = Object.keys(GAMES), found = new Map(), waiting = [...games];
    // Zwei Spiele nebeneinander, mehr Browser zugleich bremsen sich nur gegenseitig.
    const work = async () => { for (let game = waiting.shift(); game; game = waiting.shift()) found.set(game, await tour(game)); };
    await Promise.all([work(), work()]);
    const all = games.map((game) => found.get(game));
    return { errors: all.flatMap((f) => f.errors), info: all.flatMap((f) => f.notes).join("; ") };
  },
};
