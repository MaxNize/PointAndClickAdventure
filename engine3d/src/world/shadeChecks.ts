// Prüft, wen ein Raum im Schatten verbirgt (FA-E-96): Die Figur gibt es, und nichts anderes tauscht zur selben Zeit ihre Materialien.
import type { Condition, Room } from "@engine/core/schema/index.ts";
import { PLAYER, together } from "./dissolveChecks.ts";
import { snowsOnFigures } from "./figureSnow.ts";
import { suggest, type Issue } from "./issues.ts";
import type { ComposedRoom } from "./room3d.ts";
import { atoms } from "./roomChecks.ts";
import type { ShadeDef } from "./shadeSchema.ts";
import type { Room3D } from "./schema.ts";

type Add = (code: string, path: string, message: string) => void;

export function checkShades({ room, origins }: ComposedRoom, def: Pick<Room, "characters">): Issue[] {
  const cast = [...new Set((def.characters ?? []).map((p) => p.character)), PLAYER], shades = Object.entries(room.shades);
  return shades.flatMap(([name, entry], i) => {
    const key = `shades.${name}`, issues: Issue[] = [];
    const add: Add = (code, path, message) => void issues.push({ level: "error", code, file: origins.get(key) ?? `world3d/${room.id}/effekte.json`, path, message });
    if (!cast.includes(entry.actor)) add("shade.target-missing", `${key}.actor`, `„${entry.actor}“ steht nicht unter „characters“ in room.json. ${suggest(entry.actor, cast)}`);
    checkScene(key, entry, add);
    checkConflict(room, key, entry, shades.slice(0, i), add);
    return issues;
  });
}

/** Endet die Sequenz, fallen ihre Flags: Die Figur käme mit ihr aus dem Schatten, und nach dem Laden wäre sie nie darin gewesen. */
function checkScene(key: string, { if: when, fear }: ShadeDef, add: Add) {
  for (const [field, c] of [["if", when], ["fear", fear]] as const) {
    const scene = c && atoms(c).find((n) => n.startsWith("f:szene."));
    if (scene) add("room3d.invalid", `${key}.${field}`, `„${scene.slice(2)}“ gilt nur, solange die Sequenz läuft. Setz im Ablauf ein eigenes Flag und frag danach`);
  }
}

/** Wann eine Figur sich hier auflöst, je Eintrag aus `dissolves` */
const dissolvesOf = ({ dissolves, signals }: Room3D, actor: string): [string, Condition][] =>
  Object.values(signals).flatMap(({ when, drives }) => drives.flatMap((d): [string, Condition][] => (d.do === "dissolve" && dissolves[d.dissolve]?.actor === actor ? [[`dissolves.${d.dissolve}`, when]] : [])));

function checkConflict(room: Room3D, key: string, { actor, if: when }: ShadeDef, before: readonly [string, ShadeDef][], add: Add) {
  if (snowsOnFigures(room)) add("shade.conflict", key, "in diesem Raum bleibt Schnee auf Figuren liegen („figures“ unter „emitters“). Beides zugleich trägt ihr Material nicht");
  const twins = before.filter(([, other]) => other.actor === actor).map(([name, other]): [string, Condition] => [`shades.${name}`, other.if]);
  for (const [other, also] of [...twins, ...dissolvesOf(room, actor)])
    if (together(when, also) !== false) add("shade.conflict", key, `kann zugleich mit „${other}“ für „${actor}“ gelten. Schließ das in der Bedingung mit „not“ aus, sie darf dafür höchstens 12 Flags nennen`);
}
