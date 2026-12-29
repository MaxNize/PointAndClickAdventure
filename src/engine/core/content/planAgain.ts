// Öffnet eine Folge einer Karte (FA-E-74) dieselbe Karte noch einmal, oder setzt sie sie zurück? Beim Losgehen reiht der Kern die Folgen
// aller Stationen auf einmal ein (`planEffects`). Ginge es mittendrin von vorn los, liefen die übrigen danach zum zweiten Mal.
import type { Dialog, Effect, PlanBoard } from "../schema/index.ts";
import { boardLists, laterLists } from "./laterLists.ts";
import type { ContentIndex } from "./load.ts";

type Started = { name: string; list: readonly Effect[] };
/** `at`: Stelle in der Datei der Karte. `via`: Datei, die dort anläuft. `inRoom`: Es läuft beim Betreten eines Raums. */
type Spot = { at: string; via?: string; inRoom: boolean };
/** In einer anderen Datei bleibt die Stelle die, an der sie anläuft. */
const deeper = (spot: Spot, key: string | number): Spot => (spot.via === undefined ? { ...spot, at: `${spot.at}.${key}` } : spot);

/** Alles, was ein Gespräch auslösen kann, egal auf welchem Weg */
const talked = ({ nodes }: Dialog): Effect[] => Object.values(nodes).flatMap(({ effects = [], options = [] }) => [...effects, ...options.flatMap((o) => o.effects ?? [])]);

/** Was ein Effekt an seiner Stelle mitlaufen lässt. Eine eigene Aktion (`later`) beginnt erst, wenn die Karte fertig ist. */
function startedBy(e: Effect, content: ContentIndex): Started[] {
  if (e.type === "startCutscene") return [{ name: `cutscenes/${e.cutscene}`, list: content.cutscenes.get(e.cutscene)?.steps ?? [] }];
  if (e.type === "startDialog") { const def = content.dialogs.get(e.dialog); return def ? [{ name: `dialogs/${e.dialog}`, list: talked(def) }] : []; }
  if (e.type === "changeRoom") return [{ name: `rooms/${e.room} onEnter`, list: content.rooms.get(e.room)?.def.onEnter ?? [] }];
  return laterLists(e, content).filter(({ when }) => when === "now");
}

/** Je Stelle in `taken` und `empty` eine Meldung. Jede gestartete Liste zählt je Station einmal, das bricht auch Kreise ab. */
export function againProblems(def: PlanBoard, content: ContentIndex): string[] {
  return boardLists(def).flatMap(([part, effects]) => {
    const known = new Set<string>();
    const walk = (list: readonly Effect[], spot: Spot): string[] => list.flatMap((e, i) => step(e, deeper(spot, i)));
    function step(e: Effect, spot: Spot): string[] {
      if (e.type === "if") return [...walk(e.then, deeper(spot, "then")), ...walk(e.else ?? [], deeper(spot, "else"))];
      if ((e.type === "resetBoard" || e.type === "openBoard") && e.board === def.id) {
        // Beim Betreten eines Raums darf `openBoard` stehen: Nach dem Losgehen bleibt die Karte zu, solange niemand sie zurücksetzt.
        if (e.type === "openBoard" && spot.inRoom) return [];
        return [`${spot.at}${spot.via === undefined ? "" : ` über „${spot.via}“`}: „${e.type}“ für dieselbe Karte, während die Folgen der Stationen noch laufen. Es gehört hinter das „openBoard“, das die Karte öffnet`];
      }
      return startedBy(e, content).flatMap(({ name, list }) => {
        const inRoom = spot.inRoom || e.type === "changeRoom", key = `${name} ${inRoom}`;
        if (known.has(key)) return [];
        known.add(key);
        return walk(list, { at: spot.at, via: spot.via ?? name, inRoom });
      });
    }
    return walk(effects, { at: part, inRoom: false });
  });
}
