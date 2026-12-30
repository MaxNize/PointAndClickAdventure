// Prüft `boards` in szenen.json (FA-E-62): Passen Brett, Stücke, Ansicht, Knoten und Leim zusammen? Regeln: docs/vertrag/brett.md.
import type { ContentIndex } from "@engine/core/content/load.ts";
import type { Board, Effect } from "@engine/core/schema/index.ts";
import { turnsIn } from "@engine/core/state/boards.ts";
import type { BoardLook } from "../../../world/boardSchema.ts";
import { suggest, type Issue } from "../../../world/issues.ts";
import type { ComposedRoom } from "../../../world/room3d.ts";
import type { AssetNodes } from "../../../world/roomChecks.ts";
import { areaOf, halfOf, safeCount } from "./strips.ts";
import { TIMES } from "./times.ts";

type Found = { path: string; message: string };
const waits = ([first]: readonly Effect[]) => (first?.type === "wait" ? first.ms : 0);

/** Solange der Leim fest wird, wartet der Kern: Sonst zeigte der Raum das Ergebnis schon unter den Stücken. */
function glueIssues(def: Board, { glue }: BoardLook): Found[] {
  if (!glue) return [];
  if (def.rule === "plan") return [{ path: ".glue", message: "mit „rule“: „plan“ klebt nichts, beim Losgehen läuft je Platz eine eigene Liste" }];
  const { places, solved, wrong, after, limit } = def;
  const least = TIMES.end * 1000, lists = { solved, ...(after === "end" && { wrong }), ...(limit && { "limit.effects": limit.effects }) };
  return [
    ...(glue.seams.length === places.length - 1 ? [] : [{ path: ".glue.seams", message: `${glue.seams.length} Fugen, zwischen ${places.length} Plätzen liegen ${places.length - 1}` }]),
    ...Object.entries(lists).filter(([, list]) => waits(list) < least).map(([name]) => ({ path: ".glue", message: `„${name}“ des Bretts beginnt nicht mit „wait“ von mindestens ${least} ms, so lange wird der Leim fest` })),
  ];
}

/** Auf dem Tisch steht an keinem Platz ein Name. Nur Vorleser erführen ihn. */
const nameIssues = (def: Board): Found[] => (def.rule === "plan" && def.places.some(({ text }) => text !== undefined)
  ? [{ path: "", message: "die Plätze haben Namen („text“), auf dem Tisch sieht man sie nicht. Lass den Eintrag hier weg, dann zeigt die Karte sie über Papierstreifen" }] : []);

function pieceIssues(def: Board, look: BoardLook): Found[] {
  const { pieces } = def, turns = turnsIn(def), has = Object.keys(look.pieces), wants = Object.keys(pieces);
  return [
    ...wants.filter((id) => !has.includes(id)).map((id) => ({ path: ".pieces", message: `Stück „${id}“ fehlt` })),
    ...has.filter((id) => !wants.includes(id)).map((id) => ({ path: `.pieces.${id}`, message: `dieses Stück hat das Brett nicht. ${suggest(id, wants)}` })),
    ...Object.entries(look.pieces).filter(([, { turned = 0 }]) => turned >= turns).map(([id]) => ({ path: `.pieces.${id}.turned`, message: `muss kleiner sein als „turns“ des Bretts (${turns})` })),
  ];
}

/** Streifen mit Breite: Auf dem Platz ragt keiner über die Säule, daneben finden alle zugleich einen freien Ort, und am Anfang liegt jeder dort. */
function stripIssues(def: Board, look: BoardLook): Found[] {
  if (Object.values(look.pieces).every(({ wide }) => wide === undefined)) return [];
  const slack = 1e-6, halves = Object.values(look.pieces).map((piece) => halfOf(piece, turnsIn(def)));
  const found = Object.entries(look.pieces).flatMap(([id, piece], i): Found[] => {
    const half = halves[i]!, { from, x, z } = areaOf(look, half), [a, b] = piece.at;
    if (half[0] * 2 > look.column.wide + slack) return [{ path: `.pieces.${id}.wide`, message: `das Stück braucht ${(half[0] * 2).toFixed(3)} Breite, die Plätze haben nur ${look.column.wide} („column.wide“): Es ragte über lose Streifen daneben` }];
    if (from > x || z < 0) return [{ path: `.pieces.${id}.wide`, message: `das Stück passt nicht neben die Plätze auf die Unterlage („mat.size“ ${look.mat.size.join(" × ")}, „column.wide“ ${look.column.wide})` }];
    return Math.abs(a) < from - slack || Math.abs(a) > x + slack || Math.abs(b) > z + slack ? [{ path: `.pieces.${id}.at`, message: `das Stück liegt auf den Plätzen oder über dem Rand. Erlaubt: x von ${from.toFixed(3)} bis ${x.toFixed(3)} links oder rechts, z bis ${z.toFixed(3)}` }] : [];
  });
  if (found.length) return found;
  const safe = safeCount(look, halves);
  return halves.length <= safe ? [] : [{ path: ".pieces", message: `${halves.length} Streifen, aber nur ${safe} finden neben den Plätzen sicher Platz, wenn man sie ungünstig ablegt. Nimm eine größere Unterlage („mat.size“), kürzere oder weniger Streifen` }];
}

/** Teile des Raums rücken nur einmal gerade nach oben: Verschwände die Unterlage, schwebten sie, auf einer schrägen steckten sie darin. */
const carryIssues = ({ mat, tilt }: BoardLook): Found[] => (!mat.carries ? [] : [
  ...(mat.when ? [{ path: ".mat.carries", message: "geht nicht zusammen mit „mat.when“: Fehlt die Unterlage, schweben diese Teile" }] : []),
  ...(tilt ? [{ path: ".mat.carries", message: "geht nicht zusammen mit „tilt“: Auf einer schrägen Unterlage lägen diese Teile falsch" }] : []),
]);

function nodeIssues({ asset, mat, pieces, glue }: BoardLook, nodes: AssetNodes | undefined): Found[] {
  const known = nodes?.get(asset);
  if (!known) return [];
  const named = [[".mat.node", mat.node], ...Object.entries(pieces).map(([id, p]) => [`.pieces.${id}.node`, p.node]), ...(glue?.seams ?? []).map((s, i) => [`.glue.seams[${i}]`, s])] as [string, string][];
  return named.filter(([, node]) => !known.includes(node)).map(([path, node]) => ({ path, message: `„${asset}“ hat keinen Knoten „${node}“. ${suggest(node, known)}` }));
}

export function checkBoards({ room, origins }: ComposedRoom, { boards }: Pick<ContentIndex, "boards">, nodes?: AssetNodes): Issue[] {
  return Object.entries(room.boards).flatMap(([name, look]) => {
    const def = boards.get(name)?.def, found: Found[] = def ? [...pieceIssues(def, look), ...glueIssues(def, look), ...nameIssues(def), ...stripIssues(def, look)] : [{ path: "", message: `Brett „${name}“ gibt es nicht. ${suggest(name, [...boards.keys()])}` }];
    if (!room.cameras[look.camera]) found.push({ path: ".camera", message: `Ansicht „${look.camera}“ gibt es nicht. ${suggest(look.camera, Object.keys(room.cameras))}` });
    return [...found, ...carryIssues(look), ...nodeIssues(look, nodes)].map(({ path, message }): Issue => ({ level: "error", code: "room3d.board-look", file: origins.get(`boards.${name}`) ?? `world3d/${room.id}/szenen.json`, path: `boards.${name}${path}`, message }));
  });
}
