// Abschnitte eines Spielwegs für den Klicktest (`e2e/play.mjs --raum --von --bis`). Den Spielstand am Anfang rechnet der Kern
// der Engine ohne Browser aus: Er spielt alle Schritte davor. So stimmen Merker, Gegenstände und ihre Anzahl von selbst.
import path from "node:path";
import { playWalkthrough } from "../../../tools/content/demoPlay.mjs";
import { readContent } from "../../../tools/content/readContent.mjs";
import { ROOT } from "../lib/alias.mjs";

/**
 * Stand vor jedem Schritt eines Wegs, dazu einer nach dem letzten: `{ room, flags, inventory, errors }`, `errors` sind alle Fehlercodes bis dahin.
 * Spielt den Weg je Schritt einmal von vorn, das dauert zusammen unter einer Sekunde.
 */
export function statesOf(steps, { files } = readContent(path.join(ROOT, "content3d"))) {
  return Array.from({ length: steps.length + 1 }, (_, n) => {
    const { state, errors, failure } = playWalkthrough(files, { schemaVersion: 1, steps: steps.slice(0, n) });
    // „unsolvable“ heißt nur: noch nicht am Ende.
    if (failure && failure.code !== "walkthrough.unsolvable") throw new Error(`${failure.code}: ${failure.message}`);
    return { room: state.room, flags: state.flags, inventory: state.inventory, errors: errors.map((e) => e.code) };
  });
}

/**
 * Abschnitte, die `von` bis `bis` (ab 1, einschließlich) abdecken, mit `raum` nur die dort gespielten, je Besuch einer.
 * Kein Abschnitt beginnt mitten in einem Gespräch, sonst fehlte der offene Dialog: Dann rückt sein Anfang vor das Ansprechen.
 * `from` ab 0, `to` ausschließlich.
 */
export function sectionsOf(steps, states, { raum, von = 1, bis = steps.length } = {}) {
  if (!(Number.isInteger(von) && Number.isInteger(bis) && von >= 1 && von <= bis && bis <= steps.length)) throw new Error(`--von ${von} --bis ${bis}: Der Weg hat die Schritte 1 bis ${steps.length}`);
  const out = [];
  for (let i = von - 1; i < bis; i++) {
    if (raum && states[i].room !== raum) continue;
    if (out.at(-1)?.to === i) out.at(-1).to = i + 1;
    else out.push({ from: i, to: i + 1 });
  }
  if (!out.length) throw new Error(`Zwischen Schritt ${von} und ${bis} spielt nichts in „${raum}“. Es gibt: ${[...new Set(states.map((s) => s.room))].join(", ")}`);
  for (const s of out) while (steps[s.from].do === "choose") s.from--;
  return out;
}

/** Startzustand als Teil der Adresse. Gegenstände stehen darin so oft, wie Lio sie hat. */
export const queryOf = ({ room, flags, inventory }) =>
  new URLSearchParams({ room, flags: flags.join(), items: Object.entries(inventory).flatMap(([item, n]) => Array(n).fill(item)).join() }).toString();
