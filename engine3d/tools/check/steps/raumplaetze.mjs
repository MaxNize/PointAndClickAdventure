// Ein Raum, der geht und wiederkommt, darf nichts neu übersetzen und nichts liegen lassen. Mit echten Räumen, allen Paketen, Figuren
// und Dateien auf der echten Grafikkarte gezählt (e2e/roomSeats.ts), für Demo und Hauptspiel, mit WebGPU und WebGL2. In Node prüft
// dasselbe mit Kästen src/world/roomSeats.test.ts.
import { ROOT } from "../../lib/alias.mjs";
import { runNode } from "../exec.mjs";

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b), text = (o) => Object.entries(o).map(([k, v]) => `${k} ${v}`).join(", ");

/** Derselbe Schritt eine Runde später: Er darf nichts neu bauen, und danach liegt dasselbe da. `free`: Raum ohne Lichtdatei, er bringt eigene Lampen mit und baut deshalb seine Shader neu auf, aber keine Programme. */
function compare(which, { made, live, held, glb }, before, free) {
  const out = [];
  if (made.programs || made.shaders || (made.seat && !free)) out.push(`${which}: Das Wiederkommen baut neu: ${text(made)}`);
  if (!same(live, before.live)) out.push(`${which}: Auf der Grafikkarte liegt danach ${text(live)}, eine Runde davor ${text(before.live)}`);
  if (!same(held, before.held)) out.push(`${which}: Angemeldet sind danach ${text(held)}, eine Runde davor ${text(before.held)}`);
  if (glb !== before.glb) out.push(`${which}: ${glb} GLB bleiben geladen, vorher ${before.glb}`);
  return out;
}

/** Ohne Lichtdatei baut ein Raum seine Shader auf der CPU neu auf, aber nie mehr als beim Besuch davor. */
const rebuilt = (which, { made }, before, free) => (free && made.seat > before.made.seat ? [`${which}: ${made.seat} Aufbauten auf der CPU, eine Runde davor ${before.made.seat}`] : []);

/** Die erste Runde baut auf, was für immer steht. Verglichen wird ab der zweiten: Programme gegen null, Bestand gegen die Runde davor. */
export function judge(name, rounds, perLap, lit) {
  const out = [], [{ made, full, live }] = rounds;
  for (const [i, round] of rounds.entries()) {
    const which = `${name}, Besuch ${i + 1} (${round.left} → ${round.room})`, free = !lit.includes(round.room);
    if (!round.gone) out.push(`${which}: „${round.left}“ bleibt im Hauptspeicher, jemand hält ihn fest`);
    if (i >= perLap) out.push(...compare(which, round, i < 2 * perLap ? round : rounds[i - perLap], free), ...rebuilt(which, round, rounds[i - perLap], free));
  }
  if (!made.programs || !made.seat) out.push(`${name}: Schon der erste Besuch baut nichts, die Zählung sagt nichts`);
  if (!(full.buffers > live.buffers)) out.push(`${name}: Der Raum belegt keine Puffer, die Zählung sagt nichts`);
  return out;
}

export default {
  name: "raumplätze", order: 62, browser: true,
  async run() {
    const errors = [], notes = [];
    for (const game of ["demo", "hauptspiel"]) {
      const { code, out } = await runNode(ROOT, ["tools/check/roomTour.mjs", game]), line = out.split("\n").find((l) => l.startsWith("ERGEBNIS "));
      if (!line) { errors.push(`${game}: Der Rundgang endete mit Code ${code}: ${out.slice(-600)}`); continue; }
      const found = JSON.parse(line.slice(9));
      errors.push(...found.errors); notes.push(...found.notes);
    }
    return { errors, info: notes.join(", ") };
  },
};
