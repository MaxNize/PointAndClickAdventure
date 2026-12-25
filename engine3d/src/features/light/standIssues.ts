// Prüft die Vertragsregel „eine Sonne, genau ein Stand an“ (docs/vertrag/licht.md) über alle Spielstände, die in den Bedingungen
// ihrer Schaltungen vorkommen. Bei zwei Ständen zugleich stünde die Sonne irgendwo dazwischen, ohne Stand bliebe der Raum dunkel.
import type { Condition, Room } from "@engine/core/schema/index.ts";
import { evalCondition, initialState, type WorldState } from "@engine/core/state/conditions.ts";
import type { Issue } from "../../world/issues.ts";
import type { ComposedRoom } from "../../world/room3d.ts";
import { allDrives } from "../../world/roomChecks.ts";

/** Mehr Angaben (Flags und Gegenstände) in den Bedingungen einer Sonne spielt die Prüfung nicht durch: 2^12 Spielstände. */
const MOST = 12;
/** Bis zu diesem `bakeGain` trägt ein Stand nichts Sichtbares zur gemeinsamen Schicht bei. */
const DARK = 0.01;

/** Flags und Gegenstände einer Bedingung, als `flag:…` und `item:…` */
function leaves(cond: Condition): string[] {
  if ("flag" in cond) return [`flag:${cond.flag}`];
  if ("hasItem" in cond) return [`item:${cond.hasItem}`];
  if ("not" in cond) return leaves(cond.not);
  return ("all" in cond ? cond.all : cond.any).flatMap(leaves);
}

function* states(names: readonly string[]): Generator<{ state: WorldState; text: string }> {
  for (let bits = 0; bits < 2 ** names.length; bits++) {
    const on = names.filter((_, i) => bits & (1 << i)), state = initialState();
    for (const n of on) if (n.startsWith("flag:")) (state.flags as Set<string>).add(n.slice(5)); else (state.inventory as Map<string, number>).set(n.slice(5), 1);
    yield { state, text: on.length ? on.map((n) => `„${n.slice(5)}“`).join(", ") : "nichts" };
  }
}

export function standIssues(id: string, { room }: ComposedRoom, def: Pick<Room, "parts">): Issue[] {
  const lamps = Object.entries(room.lights), hosts = new Set(lamps.flatMap(([, l]) => (l.with !== undefined && l.position ? [l.with] : [])));
  const issue = (name: string, message: string): Issue => ({ level: "error", code: "room3d.invalid", file: `world3d/${id}/lights.json`, path: `lights.${name}`, message });
  /** Bedingungen, unter denen eine Lampe an ist, `undefined` ohne Schalter */
  const conditions = (name: string): (Condition | undefined)[] => allDrives(room).filter(({ drive }) => drive.do === "light" && drive.light === name)
    .map(({ key }) => (key.startsWith("signals.") ? room.signals[key.slice(8)]?.when : def.parts?.[key.slice(6)]?.visibleIf));
  return [...hosts].flatMap((host) => {
    const baked = lamps.filter(([n, l]) => (n === host || (l.with === host && l.position)) && l.bake !== "none" && (l.bakeGain ?? 1) > DARK);
    for (const [layer, list] of Map.groupBy(baked, ([, l]) => l.layer)) if (layer !== undefined && list.length > 1) return [issue(list[1]![0], `teilt sich die Schicht „${layer}“ mit ${list.filter((_, i) => i !== 1).map(([n]) => `„${n}“`).join(", ")}. Gebackenes addiert sich: Nur einer dieser Stände darf beitragen, die anderen brauchen „bakeGain“ von höchstens ${DARK}`)];
    const switches = lamps.filter(([n, l]) => n === host || l.with === host).map(([name, l]) => ({ name, stand: name === host || l.position !== undefined, when: conditions(name) }));
    const still = switches.filter((s) => s.stand && s.when.length === 0);
    if (still.length) return still.map(({ name }) => issue(name, "ist ein Stand der Sonne, aber kein Drive schaltet ihn: Er bliebe immer an"));
    const names = [...new Set(switches.flatMap((s) => s.when.flatMap((c) => (c ? leaves(c) : []))))];
    if (names.length > MOST) return [issue(host, `Die Stände der Sonne hängen an ${names.length} Flags und Gegenständen, durchspielen lassen sich höchstens ${MOST}. Fass Bedingungen in einem gemeinsamen Flag zusammen`)];
    for (const { state, text } of states(names)) {
      const on = switches.filter((s) => s.when.some((c) => !c || evalCondition(c, state))), stands = on.filter((s) => s.stand);
      if (stands.length > 1) return [issue(host, `Genau ein Stand der Sonne darf an sein. Gesetzt: ${text}, an: ${stands.map((s) => s.name).join(", ")}`)];
      if (!on.length) return [issue(host, `Kein Stand der Sonne ist an und keine Lampe löst sie ab. Gesetzt: ${text}`)];
    }
    return [];
  });
}
