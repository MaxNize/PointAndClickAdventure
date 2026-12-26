// Prüft die Ruheplätze eines Raums (FA-E-51): Jedes `rest` aus room.json gibt es unter `rests`, die Maße passen zu unseren Figuren,
// aufstehen führt auf den Weg, und nie sitzen zwei auf demselben. Räume ohne Ruheplatz melden nichts.
import { isInWalkable } from "@engine/core/geometry/polygon.ts";
import type { CharacterPlacement, Room } from "@engine/core/schema/index.ts";
import { placementOf } from "@engine/core/scene/placement.ts";
import type { WorldState } from "@engine/core/state/conditions.ts";
import { suggest, type Issue } from "./issues.ts";
import type { RestDef } from "./restSchema.ts";
import type { ComposedRoom } from "./room3d.ts";
import { atoms } from "./roomChecks.ts";
import { METERS_PER_UNIT } from "./roomShape.ts";

/** Grenzen in Metern. Sie gelten fürs Sitzen, eine andere Ruhehaltung brauchte eigene. */
const HEIGHT = [0.3, 0.7] as const, DEPTH = 0.6, DESK = [0.18, 0.3] as const, EDGE = 0.35, CLEAR = [0.45, 2] as const, REACH = 0.8, /** Rundung von Kommazahlen */ EPS = 1e-9;
/** Mehr Flags und Gegenstände probiert die Prüfung auf zwei Sitzende nicht durch */
const MOST = 12;

type Def = Pick<Room, "characters" | "walkable">;
type Seated = { p: CharacterPlacement & { rest: string }; i: number };

const cm = (m: number) => `${Math.round(m * 1000) / 10} cm`;
const outside = (v: number, [min, max]: readonly [number, number]) => v < min - EPS || v > max + EPS;

/** Alle Plätze mit Ruheplatz und ihre Stelle in `characters` */
const seatedIn = (def: Def): Seated[] => (def.characters ?? []).flatMap((p, i) => (p.rest === undefined ? [] : [{ p: { ...p, rest: p.rest }, i }]));

type Fault = [field: string, message: string];
/** Größer als erlaubt, meist in cm statt m geschrieben */
const tooBig = (field: string, what: string, v: number | undefined, max: number): Fault[] => (v !== undefined && v > max + EPS ? [[field, `${what} ${cm(v)}, erwartet höchstens ${cm(max)}. Alle Maße stehen in Metern`]] : []);
function fitFaults({ height, depth, desk, clear }: RestDef): Fault[] {
  const over = desk && desk.height - height, out: Fault[] = [];
  if (outside(height, HEIGHT)) out.push(["height", `der Sitz ist ${cm(height)} hoch, erwartet ${cm(HEIGHT[0])} bis ${cm(HEIGHT[1])}`]);
  if (over !== undefined && outside(over, DESK)) out.push(["desk.height", `die Platte liegt ${cm(over)} über dem Sitz, erwartet ${cm(DESK[0])} bis ${cm(DESK[1])}. Sonst stoßen die Schenkel an, oder die Arme reichen nicht hinauf`]);
  if (clear !== undefined && clear < CLEAR[0] - EPS) out.push(["clear", `vor der Sitzmitte sind nur ${cm(clear)} frei, Knie und Füße brauchen ${cm(CLEAR[0])}`]);
  return [...out, ...tooBig("depth", "die Tiefe des Sitzes ist", depth, DEPTH), ...tooBig("desk.edge", "die Kante der Platte liegt vor der Sitzmitte um", desk?.edge, EDGE), ...tooBig("clear", "vor der Sitzmitte frei sind", clear, CLEAR[1])];
}

/** Wohin sie aufsteht, liegt auf dem Weg und nah genug an jedem Platz, der diesen Sitz nennt. */
function leaveFaults(name: string, { leave }: RestDef, def: Def, seated: readonly Seated[]): string[] {
  if (!leave) return [];
  const far = seated.filter(({ p }) => p.rest === name).map(({ p }) => ({ who: p.character, m: Math.hypot(leave[0] - p.x, leave[1] - p.y) * METERS_PER_UNIT }));
  return [
    ...(isInWalkable(def.walkable, leave) ? [] : [`[${leave.join(", ")}] liegt nicht auf der begehbaren Fläche, dort bliebe sie nach dem Aufstehen stecken`]),
    ...far.filter(({ m }) => m > REACH + EPS).map(({ who, m }) => `[${leave.join(", ")}] liegt ${cm(m)} vom Sitz von „${who}“ entfernt, erwartet höchstens ${cm(REACH)}`),
  ];
}

/** Jeder Spielstand, den diese Bedingungen unterscheiden */
function statesOf(names: readonly string[]): WorldState[] {
  return Array.from({ length: 2 ** names.length }, (_, bits) => {
    const on = names.filter((_n, i) => bits & (1 << i)), pick = (kind: string) => on.filter((n) => n.startsWith(kind)).map((n) => n.slice(2));
    return { flags: new Set(pick("f:")), inventory: new Map(pick("i:").map((item) => [item, 1])) };
  });
}

/**
 * Sitzen die beiden sicher zugleich? Ja, wenn der eine Platz nur gilt, solange auch der andere gilt. Hängen sie an verschiedenen
 * Flags, die nie zusammen gesetzt sind (`woche1`, `woche2`), sieht man das den Bedingungen nicht an. Dann meldet die Prüfung nichts.
 */
function surelyTogether(def: Def, a: Seated, b: Seated): boolean {
  const own = (def.characters ?? []).filter((p) => p.character === a.p.character || p.character === b.p.character);
  const names = [...new Set(own.flatMap((p) => (p.visibleIf ? atoms(p.visibleIf) : [])))];
  if (names.length > MOST) return false;
  const all = def.characters!, sits = ({ p, i }: Seated, state: WorldState) => placementOf(def, p.character, state) === all[i];
  const seen = statesOf(names).map((state) => [sits(a, state), sits(b, state)] as const), both = seen.filter(([x, y]) => x && y).length;
  return both > 0 && [0, 1].some((k) => seen.filter((s) => s[k]).length === both);
}

/** Je Platz höchstens eine Meldung, auch wenn drei auf demselben Sitz säßen */
const partnerOf = (def: Def, seated: readonly Seated[], me: Seated) =>
  seated.find((other) => other.i < me.i && other.p.rest === me.p.rest && surelyTogether(def, other, me));

export function checkRests({ room, origins }: ComposedRoom, def: Def): Issue[] {
  const seated = seatedIn(def), names = Object.keys(room.rests), places = `content/rooms/${room.id}/room.json`;
  const issue = (code: string, file: string, path: string, message: string): Issue => ({ level: "error", code, file, path, message });
  return [
    ...seated.flatMap((me) => {
      const path = `characters[${me.i}].rest`, { rest, character } = me.p, other = partnerOf(def, seated, me);
      if (!names.includes(rest)) return [issue("room3d.rest-missing", places, path, `„${rest}“ steht in world3d/${room.id} nicht unter „rests“, erwartet dort { "${rest}": { "height": … } }. ${suggest(rest, names)}`)];
      return other ? [issue("room3d.rest-twice", places, path, `„${character}“ und „${other.p.character}“ (characters[${other.i}]) sitzen zugleich auf „${rest}“. Gib einer von beiden einen eigenen Ruheplatz oder eine andere „visibleIf“`)] : [];
    }),
    ...Object.entries(room.rests).flatMap(([name, rest]) => {
      const key = `rests.${name}`, file = origins.get(key) ?? `world3d/${room.id}/base.json`;
      return [
        ...fitFaults(rest).map(([field, message]) => issue("room3d.rest-fit", file, `${key}.${field}`, message)),
        ...leaveFaults(name, rest, def, seated).map((message) => issue("room3d.rest-leave", file, `${key}.leave`, message)),
      ];
    }),
  ];
}
