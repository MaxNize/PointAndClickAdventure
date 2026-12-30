// Was mitten in etwas anderem nicht geht: Effekte, solange ein Brett oder Zeitspiel offen ist, und Bretter oder Zeitspiele mitten in einem
// Gespräch oder einer Zwischensequenz (FA-E-63, FA-E-64, FA-E-68). Die Codes vergeben boardChecks.ts und timingChecks.ts.
import type { Effect } from "../schema/index.ts";
import type { ContentIndex } from "./load.ts";
import type { Uses } from "./uses.ts";

/** Sätze und Flags. Alles andere träfe auf ein offenes Brett oder Zeitspiel. `if` prüft seine beiden Listen. */
const INSIDE: readonly Effect["type"][] = ["say", "wait", "setFlag", "clearFlag", "face", "playAnimation"];

/** `what`: was offen ist, z. B. „das Brett“ */
export const forbidden = (list: readonly Effect[], where: string, what: string): string[] => list.flatMap((e, i) => {
  const here = `${where}.${i}`;
  if (e.type === "if") return [...forbidden(e.then, `${here}.then`, what), ...forbidden(e.else ?? [], `${here}.else`, what)];
  return INSIDE.includes(e.type) ? [] : [`${here}: „${e.type}“ geht nicht, solange ${what} offen ist. Erlaubt sind ${INSIDE.join(", ")} und if`];
});

const DIALOG = "content/dialogs/", CUTSCENE = "content/cutscenes/";

type Site = { file: string; where: string };
type Follow = readonly [site: Site, list: string];

/** Listen, die an einer Stelle gleich mitlaufen: „angekommen“ eines Zählers, die Folgen einer Schrittrunde oder eines Epilogs und die Listen einer Waage. `balanced` wartet nur in einem Gespräch auf dessen Ende. */
const alongside = ({ counts, weighed, rounds, refs }: Uses, cut: boolean): Follow[] => [
  ...counts.flatMap((c): Follow[] => (c.type === "advance" ? [[c, `content/counters/${c.counter}.json arrived`]] : [])),
  ...refs.flatMap((r): Follow[] => (r.kind === "epilog" ? [[r, `content/epilogs/${r.id}.json after`]] : [])),
  ...rounds.flatMap((r): Follow[] => (r.type === "stepRound" ? ["tasks", "bell", "onTime", "late"].map((part) => [r, `content/rounds/${r.round}.json ${part}`]) : [])),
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

/** Die Stellen aus `sites`, die mitten in einem Gespräch oder einer Zwischensequenz an die Reihe kommen */
export function sceneSites<T extends Site>(sites: readonly T[], uses: Uses, { rooms }: Pick<ContentIndex, "rooms">): T[] {
  const scene = inScene(uses, rooms, false), cut = inScene(uses, rooms, true);
  return sites.filter((s) => scene(s) || cut(s));
}
