// Prüfungen der Bretter (FA-E-62, FA-E-68, FA-E-70, FA-E-74, Asset-Vertrag: Brett). Verweise und nie gesetzte Flags prüft references.ts,
// fremde `setFlag` auf Flags des Bretts counterChecks.ts.
import type { Board, ContentError, Effect, PlanBoard, SolveBoard } from "../schema/index.ts";
import { boardLists } from "./laterLists.ts";
import type { ContentIndex } from "./load.ts";
import { collectUses } from "./references.ts";
import type { Uses } from "./uses.ts";

const repeated = (ids: readonly string[]) => [...new Set(ids.filter((id, i) => ids.indexOf(id) !== i))];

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

/** Eigene Sätze je Platz (FA-E-74): Der Platz muss da sein und das Stück ablehnen, sonst käme der Satz nie. */
const refusedProblems = ({ pieces, places }: PlanBoard): string[] => Object.entries(pieces).flatMap(([piece, { refusedAt = {} }]) => Object.keys(refusedAt).flatMap((at) => {
  const where = `pieces.${piece}.refusedAt.${at}`, place = places.find(({ id }) => id === at);
  if (!place) return [`${where}: Platz „${at}“ steht nicht in „places“`];
  return place.accepts.includes(piece) ? [`${where}: Platz „${at}“ nimmt das Stück, der Satz käme nie`] : [];
}));

/** Was mit `rule: "plan"` an Plätzen, Stücken und Folgen nicht zusammenpasst (FA-E-74) */
function planProblems(def: PlanBoard): string[] {
  const { pieces, places, taken, empty } = def, ids = places.map(({ id }) => id);
  return [
    ...places.flatMap(({ id, accepts }) => [
      ...accepts.filter((piece) => !Object.hasOwn(pieces, piece)).map((piece) => `places.${id}.accepts: Stück „${piece}“ steht nicht in „pieces“`),
      ...repeated(accepts).map((piece) => `places.${id}.accepts: Stück „${piece}“ steht dort mehrmals`),
    ]),
    ...Object.entries({ taken, empty }).flatMap(([part, lists]) => [
      ...Object.keys(lists).filter((at) => !ids.includes(at)).map((at) => `${part}.${at}: Platz „${at}“ steht nicht in „places“`),
      ...ids.filter((at) => !Object.hasOwn(lists, at)).map((at) => `${part}: Platz „${at}“ fehlt. Geschieht dort nichts, gehört eine leere Liste hin`),
    ]),
    ...refusedProblems(def),
    // JSON stellt solche Schlüssel nach vorn, dann stünden die Stücke nicht nach ihrem Namen (`shownBoard`).
    ...Object.keys(pieces).filter((piece) => /^\d+$/.test(piece)).map((piece) => `pieces.${piece}: Kennung nur aus Ziffern, die Reihenfolge der Stücke könnte die Lösung verraten`),
  ];
}

const layProblems = (def: Board): string[] => [
  ...repeated(def.places.map(({ id }) => id)).map((id) => `places: Platz „${id}“ gibt es mehrmals`),
  ...(def.rule === "plan" ? planProblems(def) : solutionProblems(def)),
];

/** Sätze und Flags. Alles andere träfe auf ein offenes Brett. `if` prüft seine beiden Listen. */
const INSIDE: readonly Effect["type"][] = ["say", "wait", "setFlag", "clearFlag", "face", "playAnimation"];

const forbidden = (list: readonly Effect[], where: string): string[] => list.flatMap((e, i) => {
  const here = `${where}.${i}`;
  if (e.type === "if") return [...forbidden(e.then, `${here}.then`), ...forbidden(e.else ?? [], `${here}.else`)];
  return INSIDE.includes(e.type) ? [] : [`${here}: „${e.type}“ geht nicht, solange das Brett offen ist. Erlaubt sind ${INSIDE.join(", ")} und if`];
});

/** `wrong` läuft bei offenem Brett, außer es schließt nach jedem Fehler. `needs.else` immer. Mit `rule: "plan"` läuft alles danach. */
const insideProblems = (def: Board): string[] => (def.rule === "plan" ? [] :
  boardLists(def).flatMap(([part, list]) => (part === "needs.else" || (part === "wrong" && def.after !== "end") ? forbidden(list, part) : [])));

/** Alle Plätze mit `at` brauchen ihr Klickziel im selben Raum. */
function spotProblems({ places }: Board, { rooms }: ContentIndex): string[] {
  const spots = places.flatMap(({ at }) => (at === undefined ? [] : [at]));
  const isRoom = [...rooms.values()].some(({ def }) => spots.every((at) => Object.hasOwn(def.hotspots ?? {}, at)));
  return spots.length === 0 || isRoom ? [] : [`places: Kein Raum hat alle Klickziele ${[...new Set(spots)].map((at) => `„${at}“`).join(", ")}`];
}

const DIALOG = "content/dialogs/", CUTSCENE = "content/cutscenes/";

type Site = { file: string; where: string };
type Follow = readonly [site: Site, list: string];

/** Listen, die an einer Stelle gleich mitlaufen: „angekommen“ eines Zählers und die Listen einer Waage. `balanced` wartet nur in einem Gespräch auf dessen Ende. */
const alongside = ({ counts, weighed }: Uses, cut: boolean): Follow[] => [
  ...counts.flatMap((c): Follow[] => (c.type === "advance" ? [[c, `content/counters/${c.counter}.json arrived`]] : [])),
  ...weighed.flatMap((w): Follow[] => (w.type === "putOn" ? [[w, `content/scales/${w.scale}.json tooMuch`]] : [])),
  ...weighed.flatMap((w): Follow[] => (w.type !== "clearScale" && (cut || !w.file.startsWith(DIALOG)) ? [[w, `content/scales/${w.scale}.json balanced`]] : [])),
];
/** Was eine Zwischensequenz außerdem mitnimmt: `onEnter` der Räume, die sie betritt, und ihre Gespräche */
const onTheWay = ({ spawns, refs }: Uses, rooms: ContentIndex["rooms"]): Follow[] => [
  ...spawns.map((s): Follow => [s, `${rooms.get(s.room)?.file} onEnter`]),
  ...refs.flatMap((r): Follow[] => (r.kind === "dialog" ? [[r, `${DIALOG}${r.id}.json nodes`]] : [])),
];

/**
 * Sagt je Stelle, ob sie mitten in einer Szene läuft: dort selbst oder in einer Liste, die dort mitläuft. Mit `cut` zählen nur
 * Zwischensequenzen. Ein Gespräch ohne Sequenz nimmt keinen Raum mit, es schließt beim Raumwechsel.
 */
function inScene(uses: Uses, rooms: ContentIndex["rooms"], cut: boolean): (site: Site) => boolean {
  const lists = new Set<string>(), follows = [...alongside(uses, cut), ...(cut ? onTheWay(uses, rooms) : [])];
  const inside = ({ file, where }: Site) => file.startsWith(CUTSCENE) || (!cut && file.startsWith(DIALOG)) || lists.has(`${file} ${where.split(".")[0]}`);
  // Jede Liste kommt höchstens einmal dazu, auch wenn Räume im Kreis führen.
  for (let before = -1; before < lists.size; ) {
    before = lists.size;
    for (const [site, list] of follows) if (inside(site)) lists.add(list);
  }
  return inside;
}

/** Stellen, an denen ein Brett mitten in einem Gespräch oder einer Zwischensequenz aufginge */
function sceneSites(uses: Uses, { rooms }: ContentIndex) {
  const scene = inScene(uses, rooms, false), cut = inScene(uses, rooms, true);
  return uses.boards.filter((b) => b.type === "openBoard" && (scene(b) || cut(b)));
}

export function boardErrors(content: ContentIndex): ContentError[] {
  const own = [...content.boards.values()].flatMap(({ def, file }) => {
    const as = (code: string) => (message: string): ContentError => ({ code, file, message });
    return [
      ...layProblems(def).map(as("board.solution-invalid")), ...insideProblems(def).map(as("board.effect-inside")),
      ...spotProblems(def, content).map(as("content.ref-missing")),
    ];
  });
  return [...own, ...sceneSites(collectUses(content), content).map(({ board, file, where }) => ({
    code: "board.in-scene", file, message: `${where}: Brett „${board}“ öffnet mitten in einem Gespräch oder einer Zwischensequenz. openBoard gehört in die Liste dahinter`,
  }))];
}
