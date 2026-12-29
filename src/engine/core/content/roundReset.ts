// Steht die Spielfigur nach „entdeckt“ noch im Kreis? (FA-E-71, Asset-Vertrag: Schrittrunde). `resetRound` stellt die Wächter sofort an
// ihre Posten. Bleibt die Spielfigur dabei stehen, entdeckt sie derselbe Wächter gleich wieder, und das Spiel käme nie zur Ruhe.
import type { Dialog, Effect } from "../schema/index.ts";
import type { PostRound } from "../schema/round.ts";
import { laterLists } from "./laterLists.ts";
import type { ContentIndex } from "./load.ts";

/** `seen`: Runde läuft noch, `reset`: zurückgesetzt und noch im Kreis, `gone`: Raum gewechselt oder Spiel zu Ende. Ein Spawn liegt nie im Kreis. */
type Place = "seen" | "reset" | "gone";
type Places = ReadonlySet<Place>;

/** Antworten eines Knotens. Ohne Antwort endet das Gespräch dort. */
const waysOut = ({ options = [] }: Dialog["nodes"][string]): readonly { effects?: Effect[] | undefined; next?: string | undefined }[] => (options.length > 0 ? options : [{}]);
const both = (a: Places, b: Places): Places => new Set([...a, ...b]);

/**
 * Bleibt sie auf einem Weg durch `spotted` nach `resetRound` stehen? Zwischensequenzen, Gespräche und Listen, die gleich mitlaufen, zählen mit.
 * Ob zwei `if` zusammenhängen, weiß die Prüfung nicht: Beides gehört in denselben Zweig.
 */
export function staysAfterReset({ id, spotted }: PostRound, content: ContentIndex): boolean {
  /** Wo sie nach der Liste sein kann. `open` bricht ab, was sich gegenseitig startet. */
  const run = (list: readonly Effect[], from: Places, open: readonly string[]): Places => list.reduce((at, e) => step(e, at, open), from);

  function step(e: Effect, at: Places, open: readonly string[]): Places {
    if (e.type === "changeRoom" || e.type === "endGame") return new Set(["gone"]);
    if (e.type === "resetRound") return e.round === id ? new Set([...at].map((p) => (p === "gone" ? p : "reset"))) : at;
    if (e.type === "if") return both(run(e.then, at, open), run(e.else ?? [], at, open));
    if (e.type === "startCutscene") return enter(`cutscenes/${e.cutscene}`, open, at, (now) => run(content.cutscenes.get(e.cutscene)?.steps ?? [], at, now));
    if (e.type === "startEpilog") return enter(`epilogs/${e.epilog}`, open, at, (now) => run(content.epilogs.get(e.epilog)?.def.after ?? [], at, now));
    if (e.type === "startDialog") return enter(`dialogs/${e.dialog}`, open, at, (now) => talk(content.dialogs.get(e.dialog), at, now));
    return laterLists(e, content).filter(({ when }) => when === "now")
      .reduce((now, { name, list }) => both(now, enter(name, open, now, (inner) => run(list, now, inner))), at);
  }

  const enter = (name: string, open: readonly string[], at: Places, go: (open: readonly string[]) => Places): Places => (open.includes(name) ? at : go([...open, name]));

  /** Alle Wege durch ein Gespräch. Jeder Knoten kommt je Ort höchstens einmal an die Reihe. */
  function talk(d: Dialog | undefined, at: Places, open: readonly string[]): Places {
    if (!d) return at;
    const known = new Set<string>(), ends = new Set<Place>(), todo = [...at].map((place) => ({ node: d.start, place }));
    const leave = (to: string | undefined, places: Places) => places.forEach((place) => { if (to === undefined) ends.add(place); else todo.push({ node: to, place }); });
    for (let next = todo.pop(); next; next = todo.pop()) {
      const { node, place } = next, def = d.nodes[node];
      if (!def || known.has(`${place} ${node}`)) continue;
      known.add(`${place} ${node}`);
      const said = run(def.effects ?? [], new Set([place]), open);
      waysOut(def).forEach(({ effects = [], next: to }) => leave(to, run(effects, said, open)));
    }
    return ends;
  }

  return run(spotted, new Set(["seen"]), []).has("reset");
}
