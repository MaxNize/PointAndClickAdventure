// Prüfungen der Bretter (FA-E-62, FA-E-68, FA-E-70, FA-E-74, Asset-Vertrag: Brett). Verweise und nie gesetzte Flags prüft references.ts,
// fremde `setFlag` auf Flags des Bretts counterChecks.ts, Karten mit `rule: "plan"` planChecks.ts.
import type { Board, ContentError, SolveBoard } from "../schema/index.ts";
import { forbidden, sceneSites } from "./insideChecks.ts";
import { boardLists } from "./laterLists.ts";
import type { ContentIndex } from "./load.ts";
import { planProblems, repeated } from "./planChecks.ts";
import { collectUses } from "./references.ts";

/** Was an Plätzen und Lösung nicht zusammenpasst. So ließe sich das Brett nie lösen. */
function solutionProblems({ pieces, places, solution, turns = 1 }: SolveBoard): string[] {
  const wanted = Object.entries(solution);
  return [
    ...wanted.filter(([at]) => !places.some(({ id }) => id === at)).map(([at]) => `solution.${at}: Platz „${at}“ steht nicht in „places“`),
    ...wanted.filter(([, { piece }]) => !Object.hasOwn(pieces, piece)).map(([at, { piece }]) => `solution.${at}: Stück „${piece}“ steht nicht in „pieces“`),
    ...repeated(wanted.map(([, { piece }]) => piece)).map((piece) => `solution: Stück „${piece}“ gehört auf mehrere Plätze`),
    ...wanted.filter(([, { turn = 0 }]) => turn >= turns).map(([at, { turn }]) => `solution.${at}: „turn“ ist ${turn}, bei ${turns} Drehschritten geht es nur bis ${turns - 1}`),
  ];
}

const layProblems = (def: Board, content: ContentIndex): string[] => [
  ...repeated(def.places.map(({ id }) => id)).map((id) => `places: Platz „${id}“ gibt es mehrmals`),
  ...(def.rule === "plan" ? planProblems(def, content) : solutionProblems(def)),
];

/** `wrong` läuft bei offenem Brett, außer es schließt nach jedem Fehler. `needs.else` immer. Mit `rule: "plan"` läuft alles danach. */
const insideProblems = (def: Board): string[] => (def.rule === "plan" ? [] :
  boardLists(def).flatMap(([part, list]) => (part === "needs.else" || (part === "wrong" && def.after !== "end") ? forbidden(list, part, "das Brett") : [])));

/** Alle Plätze mit `at` brauchen ihr Klickziel im selben Raum. */
function spotProblems({ places }: Board, { rooms }: ContentIndex): string[] {
  const spots = places.flatMap(({ at }) => (at === undefined ? [] : [at]));
  const isRoom = [...rooms.values()].some(({ def }) => spots.every((at) => Object.hasOwn(def.hotspots ?? {}, at)));
  return spots.length === 0 || isRoom ? [] : [`places: Kein Raum hat alle Klickziele ${[...new Set(spots)].map((at) => `„${at}“`).join(", ")}`];
}

export function boardErrors(content: ContentIndex): ContentError[] {
  const own = [...content.boards.values()].flatMap(({ def, file }) => {
    const as = (code: string) => (message: string): ContentError => ({ code, file, message });
    return [
      ...layProblems(def, content).map(as("board.solution-invalid")), ...insideProblems(def).map(as("board.effect-inside")),
      ...spotProblems(def, content).map(as("content.ref-missing")),
    ];
  });
  const uses = collectUses(content);
  return [...own, ...sceneSites(uses.boards.filter(({ type }) => type === "openBoard"), uses, content).map(({ board, file, where }) => ({
    code: "board.in-scene", file, message: `${where}: Brett „${board}“ öffnet mitten in einem Gespräch oder einer Zwischensequenz. openBoard gehört in die Liste dahinter`,
  }))];
}
