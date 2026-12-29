// Prüfungen der Bretter (FA-E-62, FA-E-68, FA-E-70, Asset-Vertrag: Brett). Verweise und nie gesetzte Flags prüft references.ts,
// fremde `setFlag` auf Flags des Bretts counterChecks.ts.
import type { Board, ContentError, Effect } from "../schema/index.ts";
import { boardLists } from "./laterLists.ts";
import type { ContentIndex } from "./load.ts";
import { collectUses } from "./references.ts";
import type { Uses } from "./uses.ts";

const repeated = (ids: readonly string[]) => [...new Set(ids.filter((id, i) => ids.indexOf(id) !== i))];

/** Was an Plätzen und Lösung nicht zusammenpasst. So ließe sich das Brett nie lösen. */
function solutionProblems({ pieces, places, solution, turns = 1 }: Board): string[] {
  const wanted = Object.entries(solution);
  return [
    ...repeated(places.map(({ id }) => id)).map((id) => `places: Platz „${id}“ gibt es mehrmals`),
    ...wanted.filter(([at]) => !places.some(({ id }) => id === at)).map(([at]) => `solution.${at}: Platz „${at}“ steht nicht in „places“`),
    ...wanted.filter(([, { piece }]) => !Object.hasOwn(pieces, piece)).map(([at, { piece }]) => `solution.${at}: Stück „${piece}“ steht nicht in „pieces“`),
    ...repeated(wanted.map(([, { piece }]) => piece)).map((piece) => `solution: Stück „${piece}“ gehört auf mehrere Plätze`),
    ...wanted.filter(([, { turn = 0 }]) => turn >= turns).map(([at, { turn }]) => `solution.${at}: „turn“ ist ${turn}, bei ${turns} Drehschritten geht es nur bis ${turns - 1}`),
  ];
}

/** Sätze und Flags. Alles andere träfe auf ein offenes Brett. `if` prüft seine beiden Listen. */
const INSIDE: readonly Effect["type"][] = ["say", "wait", "setFlag", "clearFlag", "face", "playAnimation"];

const forbidden = (list: readonly Effect[], where: string): string[] => list.flatMap((e, i) => {
  const here = `${where}.${i}`;
  if (e.type === "if") return [...forbidden(e.then, `${here}.then`), ...forbidden(e.else ?? [], `${here}.else`)];
  return INSIDE.includes(e.type) ? [] : [`${here}: „${e.type}“ geht nicht, solange das Brett offen ist. Erlaubt sind ${INSIDE.join(", ")} und if`];
});

/** `wrong` läuft bei offenem Brett, außer es schließt nach jedem Fehler. `needs.else` immer. */
const insideProblems = (def: Board): string[] =>
  boardLists(def).flatMap(([part, list]) => (part === "needs.else" || (part === "wrong" && def.after !== "end") ? forbidden(list, part) : []));

/** Alle Plätze mit `at` brauchen ihr Klickziel im selben Raum. */
function spotProblems({ places }: Board, { rooms }: ContentIndex): string[] {
  const spots = places.flatMap(({ at }) => (at === undefined ? [] : [at]));
  const isRoom = [...rooms.values()].some(({ def }) => spots.every((at) => Object.hasOwn(def.hotspots ?? {}, at)));
  return spots.length === 0 || isRoom ? [] : [`places: Kein Raum hat alle Klickziele ${[...new Set(spots)].map((at) => `„${at}“`).join(", ")}`];
}

const DIALOG = "content/dialogs/", CUTSCENE = "content/cutscenes/";

/**
 * Stellen, an denen ein Brett mitten in einem Gespräch oder einer Zwischensequenz aufginge: dort selbst oder in einer Liste, die dort
 * gleich mitläuft („angekommen“ eines Zählers, Listen einer Waage). `balanced` wartet nur in einem Gespräch auf dessen Ende.
 */
function sceneSites({ counts, weighed, boards }: Uses) {
  const lists = new Set<string>();
  const inScene = ({ file, where }: { file: string; where: string }) =>
    file.startsWith(DIALOG) || file.startsWith(CUTSCENE) || lists.has(`${file} ${where.split(".")[0]}`);
  for (let before = -1; before < lists.size; ) {
    before = lists.size;
    for (const c of counts) if (c.type === "advance" && inScene(c)) lists.add(`content/counters/${c.counter}.json arrived`);
    for (const w of weighed) {
      if (w.type === "clearScale" || !inScene(w)) continue;
      if (w.type === "putOn") lists.add(`content/scales/${w.scale}.json tooMuch`);
      if (!w.file.startsWith(DIALOG)) lists.add(`content/scales/${w.scale}.json balanced`);
    }
  }
  return boards.filter((b) => b.type === "openBoard" && inScene(b));
}

export function boardErrors(content: ContentIndex): ContentError[] {
  const own = [...content.boards.values()].flatMap(({ def, file }) => {
    const as = (code: string) => (message: string): ContentError => ({ code, file, message });
    return [
      ...solutionProblems(def).map(as("board.solution-invalid")), ...insideProblems(def).map(as("board.effect-inside")),
      ...spotProblems(def, content).map(as("content.ref-missing")),
    ];
  });
  return [...own, ...sceneSites(collectUses(content)).map(({ board, file, where }) => ({
    code: "board.in-scene", file, message: `${where}: Brett „${board}“ öffnet mitten in einem Gespräch oder einer Zwischensequenz. openBoard gehört in die Liste dahinter`,
  }))];
}
