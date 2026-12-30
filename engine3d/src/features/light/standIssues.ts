// Prüft die Vertragsregel „eine Sonne, genau ein Stand an“ (docs/vertrag/licht.md) über alle Spielstände, die in den Bedingungen
// ihrer Schaltungen vorkommen. Bei zwei Ständen zugleich stünde die Sonne irgendwo dazwischen, ohne Stand bliebe der Raum dunkel.
// In einem Spiel aus Schichten geht das je Kapitel: Zwei Kapitel gelten nie zugleich, innerhalb eines Kapitels zählt jede Kombination.
import type { Condition, Room } from "@engine/core/schema/index.ts";
import { evalCondition, initialState, subConditions, type WorldState } from "@engine/core/state/conditions.ts";
import type { Issue } from "../../world/issues.ts";
import type { ComposedRoom } from "../../world/room3d.ts";
import { allDrives } from "../../world/roomChecks.ts";
import { reduce, sectionsOf, type Fixed } from "./sections.ts";

/** Mehr Angaben (Flags und Gegenstände) in den Bedingungen einer Sonne spielt die Prüfung je Kapitel nicht durch: 2^12 Spielstände. */
const MOST = 12;
/** Bis zu diesem `bakeGain` trägt ein Stand nichts Sichtbares zur gemeinsamen Schicht bei. */
const DARK = 0.01;

/** Flags und Gegenstände einer Bedingung, als `flag:…` und `item:…` */
function leaves(cond: Condition): string[] {
  if ("flag" in cond) return [`flag:${cond.flag}`];
  if ("hasItem" in cond) return [`item:${cond.hasItem}`];
  return subConditions(cond).flatMap(leaves);
}

/** Alle Spielstände aus `names`. `set`: Flags früherer Kapitel, sie stehen nur im Text */
function* states(names: readonly string[], set: readonly string[]): Generator<{ state: WorldState; text: string }> {
  for (let bits = 0; bits < 2 ** names.length; bits++) {
    const on = names.filter((_, i) => bits & (1 << i)), state = initialState(), said = [...set, ...on.map((n) => n.slice(5))];
    for (const n of on) if (n.startsWith("flag:")) (state.flags as Set<string>).add(n.slice(5)); else (state.inventory as Map<string, number>).set(n.slice(5), 1);
    yield { state, text: said.length ? said.map((n) => `„${n}“`).join(", ") : "nichts" };
  }
}

/** Lampe, ob sie ein Stand der Sonne ist, und wann sie an ist. Eine Bedingung `undefined` heißt immer. */
type Switch = { name: string; stand: boolean; when: readonly (Condition | undefined)[] };

/** Was an den Schaltungen einer Sonne in einem Kapitel nicht stimmt, höchstens eine Meldung */
function wrongIn(fixed: Fixed, switches: readonly Switch[]): string | undefined {
  const now = switches.map((s) => ({ ...s, when: s.when.map((c) => (c ? reduce(c, fixed) : true)) })), set = [...fixed].flatMap(([flag, on]) => (on ? [flag] : []));
  const names = [...new Set(now.flatMap((s) => s.when.flatMap((c) => (typeof c === "boolean" ? [] : leaves(c)))))], where = fixed.size ? (set.length ? ` ab „${set.at(-1)}“` : ` vor „${[...fixed.keys()][0]}“`) : "";
  if (names.length > MOST) return `Die Stände der Sonne hängen${where} an ${names.length} Flags und Gegenständen, durchspielen lassen sich höchstens ${MOST}. Fass Bedingungen in einem gemeinsamen Flag zusammen`;
  for (const { state, text } of states(names, set)) {
    const on = now.filter((s) => s.when.some((c) => (typeof c === "boolean" ? c : evalCondition(c, state)))), stands = on.filter((s) => s.stand);
    if (stands.length > 1) return `Genau ein Stand der Sonne darf an sein. Gesetzt: ${text}, an: ${stands.map((s) => s.name).join(", ")}`;
    if (!on.length) return `Kein Stand der Sonne ist an und keine Lampe löst sie ab. Gesetzt: ${text}`;
  }
  return undefined;
}

/** `sinces`: ab welchem Flag jede Schicht gilt, die unterste zuerst (`readWorld`). Ohne sie ist das Spiel ein einziges Kapitel. */
export function standIssues(id: string, { room }: ComposedRoom, def: Pick<Room, "parts">, sinces: readonly string[] = []): Issue[] {
  const lamps = Object.entries(room.lights), hosts = new Set(lamps.flatMap(([, l]) => (l.with !== undefined && l.position ? [l.with] : [])));
  const issue = (name: string, message: string): Issue => ({ level: "error", code: "room3d.invalid", file: `world3d/${id}/lights.json`, path: `lights.${name}`, message });
  /** Bedingungen, unter denen eine Lampe an ist, `undefined` ohne Schalter */
  const conditions = (name: string): (Condition | undefined)[] => allDrives(room).filter(({ drive }) => drive.do === "light" && drive.light === name)
    .map(({ key }) => (key.startsWith("signals.") ? room.signals[key.slice(8)]?.when : def.parts?.[key.slice(6)]?.visibleIf));
  return [...hosts].flatMap((host) => {
    const baked = lamps.filter(([n, l]) => (n === host || (l.with === host && l.position)) && l.bake !== "none" && (l.bakeGain ?? 1) > DARK);
    for (const [layer, list] of Map.groupBy(baked, ([, l]) => l.layer)) if (layer !== undefined && list.length > 1) return [issue(list[1]![0], `teilt sich die Schicht „${layer}“ mit ${list.filter((_, i) => i !== 1).map(([n]) => `„${n}“`).join(", ")}. Gebackenes addiert sich: Nur einer dieser Stände darf beitragen, die anderen brauchen „bakeGain“ von höchstens ${DARK}`)];
    const switches = lamps.filter(([n, l]) => n === host || l.with === host).map(([name, l]): Switch => ({ name, stand: name === host || l.position !== undefined, when: conditions(name) }));
    const still = switches.filter((s) => s.stand && s.when.length === 0);
    if (still.length) return still.map(({ name }) => issue(name, "ist ein Stand der Sonne, aber kein Drive schaltet ihn: Er bliebe immer an"));
    const asked = new Set(switches.flatMap((s) => s.when.flatMap((c) => (c ? leaves(c) : []))));
    for (const fixed of sectionsOf(sinces.filter((flag) => asked.has(`flag:${flag}`)))) {
      const message = wrongIn(fixed, switches);
      if (message !== undefined) return [issue(host, message)];
    }
    return [];
  });
}
