// Prüfungen einer Karte zum Wegplanen (FA-E-74, Asset-Vertrag: Brett): Passen Stücke, Stationen, Namen und Folgen zusammen?
import type { PlanBoard } from "../schema/index.ts";
import type { ContentIndex } from "./load.ts";
import { againProblems } from "./planAgain.ts";

export const repeated = (ids: readonly string[]): string[] => [...new Set(ids.filter((id, i) => ids.indexOf(id) !== i))];

/** Stücke, die nirgends passen, und Plätze, die sich um ein einziges Stück streiten: Einer davon bliebe immer leer. */
function uselessProblems({ pieces, places }: PlanBoard): string[] {
  const only = places.flatMap(({ accepts }) => (new Set(accepts).size === 1 ? [accepts[0]!] : []));
  return [
    ...Object.keys(pieces).filter((piece) => !places.some(({ accepts }) => accepts.includes(piece))).map((piece) => `pieces.${piece}: Kein Platz nimmt das Stück, es steht in keinem „accepts“`),
    ...repeated(only).map((piece) => `places: Mehrere Plätze nehmen nur das Stück „${piece}“, einer davon bliebe immer leer`),
  ];
}

/** Namen der Stationen: alle oder keine, sonst stünde „Platz 2“ neben „Am Tor“. */
function nameProblems({ places }: PlanBoard): string[] {
  const names = places.flatMap(({ text }) => (text === undefined ? [] : [text.trim()])), bare = places.filter(({ text }) => text === undefined);
  return [
    ...(names.length > 0 ? bare.map(({ id }) => `places.${id}: „text“ fehlt. Entweder haben alle Plätze einen Namen oder keiner`) : []),
    ...repeated(names).map((name) => `places: Der Name „${name}“ steht an mehreren Plätzen`),
  ];
}

/** Eigene Sätze je Platz (FA-E-74): Der Platz muss da sein und das Stück ablehnen, sonst käme der Satz nie. */
const refusedProblems = ({ pieces, places }: PlanBoard): string[] => Object.entries(pieces).flatMap(([piece, { refusedAt = {} }]) => Object.keys(refusedAt).flatMap((at) => {
  const where = `pieces.${piece}.refusedAt.${at}`, place = places.find(({ id }) => id === at);
  if (!place) return [`${where}: Platz „${at}“ steht nicht in „places“`];
  return place.accepts.includes(piece) ? [`${where}: Platz „${at}“ nimmt das Stück, der Satz käme nie`] : [];
}));

/** Was mit `rule: "plan"` an Plätzen, Stücken und Folgen nicht zusammenpasst (FA-E-74) */
export function planProblems(def: PlanBoard, content: ContentIndex): string[] {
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
    ...refusedProblems(def), ...uselessProblems(def), ...nameProblems(def), ...againProblems(def, content),
    // JSON stellt solche Schlüssel nach vorn, dann stünden die Stücke nicht nach ihrem Namen (`shownBoard`).
    ...Object.keys(pieces).filter((piece) => /^\d+$/.test(piece)).map((piece) => `pieces.${piece}: Kennung nur aus Ziffern, die Reihenfolge der Stücke könnte die Lösung verraten`),
  ];
}
