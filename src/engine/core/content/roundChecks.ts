// Prüfungen der Schrittrunden (FA-E-71, FA-E-72, Asset-Vertrag: Schrittrunde). Verweise und nie gesetzte Flags prüft references.ts,
// fremde `setFlag` auf Flags der Runde counterChecks.ts.
import { EPSILON, distance } from "../geometry/polygon.ts";
import { findPath } from "../pathfinding/findPath.ts";
import type { CharacterPlacement, ContentError, Point, Room } from "../schema/index.ts";
import type { PostRound, Round, WalkRound } from "../schema/round.ts";
import { figuresOf } from "../state/rounds.ts";
import type { ContentIndex } from "./load.ts";
import { collectUses } from "./references.ts";
import { staysAfterReset } from "./roundReset.ts";
import type { Uses } from "./uses.ts";

type Spot = { x: number; y: number };
type Homes = { figure: string; places: { p: CharacterPlacement; where: string }[] }[];

const pointOf = ({ x, y }: Spot): Point => [x, y];
const repeated = (ids: readonly string[]) => [...new Set(ids.filter((id, i) => ids.indexOf(id) !== i))];

/** Ausgangsplätze je Figur, wie sie im Raum geschrieben stehen */
const homesOf = (def: Round, room: Room): Homes => [...new Set(figuresOf(def))].map((figure) => ({
  figure, places: (room.characters ?? []).flatMap((p, i) => (p.character === figure ? [{ p, where: `characters.${i}` }] : [])),
}));

/** Ohne Eintrag stünde sie nie im Raum. Eine unbekannte Figur meldet schon references.ts. */
const absent = (homes: Homes, room: Room, { characters }: ContentIndex): string[] =>
  homes.filter(({ figure, places }) => places.length === 0 && characters.has(figure)).map(({ figure }) => `Figur „${figure}“ hat keinen Eintrag in „characters“ von „${room.id}“. Dort steht sie vor dem ersten Schritt`);

/** JSON ordnet Schlüssel aus Ziffern der Größe nach, die Reihenfolge der Datei ginge verloren. */
const numericTasks = ({ tasks }: Round): string[] =>
  Object.keys(tasks).filter((task) => /^\d+$/.test(task)).map((task) => `tasks.${task}: Die Kennung braucht einen Buchstaben, z. B. „a${task}“. Sonst gilt die Reihenfolge der Datei nicht`);

function misplaced({ path, tasks }: WalkRound): string[] {
  const goal = path.at(-1)!.id;
  return [
    ...repeated(path.map(({ id }) => id)).map((id) => `path: Punkt „${id}“ gibt es mehrmals`),
    ...Object.entries(tasks).flatMap(([task, { at }]) => {
      if (!path.some(({ id }) => id === at)) return [`tasks.${task}.at: Punkt „${at}“ steht nicht in „path“`];
      return at === goal ? [`tasks.${task}.at: „${at}“ ist das Ziel. Dort hält keine Aufgabe die Figur mehr auf`] : [];
    }),
  ];
}

/** Weshalb eine Figur nicht zu Fuß von `from` nach `to` kommt */
function blocked({ walkable }: Room, from: Spot, to: Spot) {
  const way = findPath(walkable, pointOf(from), pointOf(to));
  return way.ok ? undefined : way.error;
}

/** Vom Ausgangsplatz über alle Punkte. Liegt ein Punkt daneben, zählt nur der Weg dorthin, nicht auch der von ihm weg. */
const walkProblems = ({ figure, path }: WalkRound, room: Room, homes: Homes): string[] => [
  ...homes.flatMap(({ places }) => places.map(({ p, where }) => ({ from: p, name: where, to: path[0]!, error: blocked(room, p, path[0]!) }))),
  ...path.slice(1).map((to, i) => ({ from: path[i]!, name: `„${path[i]!.id}“`, to, error: blocked(room, path[i]!, to) })).filter(({ error }) => error?.code !== "path.start-outside"),
].flatMap(({ name, to, error }) => (error ? [`„${figure}“ kommt nicht zu Fuß von ${name} nach „${to.id}“: ${error.message}`] : []));

/** Von jedem Posten zu jeder Aufgabe. Sonst bliebe sie offen, sobald nur dieser Wächter frei ist. */
const postProblems = ({ tasks }: PostRound, room: Room, homes: Homes): string[] => homes.flatMap(({ figure, places }) => places.flatMap(({ p, where }) =>
  Object.entries(tasks).flatMap(([task, spot]) => {
    const error = blocked(room, p, spot);
    return error ? [`„${figure}“ kommt nicht zu Fuß von ${where} zu „${task}“: ${error.message}`] : [];
  })));

/** Figuren, die sitzen oder die noch etwas anderes durch diesen Raum schickt */
function unfit(def: Round, homes: Homes, { rounds, counters }: ContentIndex): string[] {
  const all = [...rounds.values()].map((r) => r.def), before = all.slice(0, all.findIndex(({ id }) => id === def.id)).filter(({ room }) => room === def.room);
  return [
    ...repeated(figuresOf(def)).map((figure) => `„${figure}“ steht mehrmals in „figures“`),
    ...homes.flatMap(({ figure, places }) => [
      ...places.filter(({ p }) => p.rest !== undefined).map(({ where }) => `„${figure}“ hat an ${where} ein „rest“. Wer sitzt, geht nicht`),
      ...before.filter((other) => figuresOf(other).includes(figure)).map(({ id }) => `„${figure}“ gehört in diesem Raum schon zur Schrittrunde „${id}“`),
      ...[...counters.values()].filter((c) => c.def.figure === figure && places.length > 0).map((c) => `„${figure}“ geht in diesem Raum schon mit dem Handlungszähler „${c.def.id}“`),
    ]),
  ];
}

/** Dort stünde die Spielfigur gleich nach dem Betreten im Kreis, auch jedes Mal nach „zurück zum Anfang“. */
const spawnsInZone = ({ figures }: PostRound, { spawns }: Room): string[] => figures.flatMap(({ figure, zone }) =>
  Object.entries(spawns).filter(([, at]) => distance(pointOf(at), pointOf(zone)) <= zone.radius + EPSILON).map(([spawn]) => `Spawn „${spawn}“ liegt im Kreis von „${figure}“`));

const as = (code: string, file: string) => (message: string): ContentError => ({ code, file, message });

/** Was schon ohne den Raum auffällt */
function aloneErrors(def: Round, file: string, content: ContentIndex): ContentError[] {
  const numeric = numericTasks(def).map(as("round.task-id-numeric", file));
  if (def.rule === "walk") return [...numeric, ...misplaced(def).map(as("round.task-misplaced", file))];
  const stays = "spotted: Nach resetRound steht die Spielfigur noch im Kreis und wird sofort wieder entdeckt. Dahinter gehört ein changeRoom, auch in denselben Raum";
  return staysAfterReset(def, content) ? [...numeric, as("round.reset-stays", file)(stays)] : numeric;
}

function roomErrors(def: Round, file: string, room: Room, content: ContentIndex): ContentError[] {
  const homes = homesOf(def, room), ways = def.rule === "walk" ? walkProblems(def, room, homes) : postProblems(def, room, homes);
  return [
    ...absent(homes, room, content).map(as("content.ref-missing", file)), ...unfit(def, homes, content).map(as("round.figure-invalid", file)),
    ...ways.map(as("round.unreachable", file)), ...(def.rule === "post" ? spawnsInZone(def, room).map(as("round.spawn-in-zone", file)) : []),
  ];
}

/** Geprüft wird der Raum, wie er in der Datei steht. Gibt es ihn nicht, meldet das schon references.ts. */
function ownErrors(def: Round, file: string, content: ContentIndex): ContentError[] {
  const entry = content.rooms.get(def.room), room = entry?.written ?? entry?.def;
  return [...aloneErrors(def, file, content), ...(room ? roomErrors(def, file, room, content) : [])];
}

/** Stellen mit `startTask` und `stepRound`. Eine unbekannte Runde meldet schon references.ts. */
function siteErrors({ rounds: sites }: Uses, { rounds }: ContentIndex): ContentError[] {
  return sites.flatMap(({ type, round, task, file, where }) => {
    const def = rounds.get(round)?.def;
    if (type === "startTask" && def && !Object.hasOwn(def.tasks, task!)) return [{ code: "round.task-unknown", file, message: `${where}: Aufgabe „${task}“ gibt es in der Schrittrunde „${round}“ nicht` }];
    if (type !== "stepRound" || !/(?:^|\.)verbs\.look\./.test(where)) return [];
    return [{ code: "round.look-steps", file, message: `${where}: Ansehen darf kein Schritt sein. Nimm stepRound für „${round}“ heraus oder gib der Handlung ein anderes Verb` }];
  });
}

export const roundErrors = (content: ContentIndex): ContentError[] =>
  [...[...content.rounds.values()].flatMap(({ def, file }) => ownErrors(def, file, content)), ...siteErrors(collectUses(content), content)];
