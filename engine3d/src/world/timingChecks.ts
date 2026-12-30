// Prüft `timings` eines Raums (docs/vertrag/zeitspiel.md): Verweise im Raum und, sobald der Kern die Zeitspiele kennt, ob Bild und Regeln
// zusammenpassen. Knoten prüft roomChecks.ts mit allen anderen.
import type { Room } from "@engine/core/schema/index.ts";
import type { Timing } from "@engine/core/schema/timing.ts";
import { suggest, type Issue } from "./issues.ts";
import type { ComposedRoom } from "./room3d.ts";
import type { Room3D } from "./schema.ts";
import { markFlag } from "./sceneSchema.ts";
import type { TimingView } from "./timingSchema.ts";

const nodesOf = ({ nodes: { skin, streaks, foam }, rounds = [] }: TimingView) => [
  ...Object.entries({ skin, streaks, foam }).map(([k, node]) => ({ node, path: `nodes.${k}` })),
  ...rounds.flatMap(({ bubbles }, i) => bubbles.map((node, k) => ({ node, path: `rounds[${i}].bubbles[${k}]` }))),
];
/** Alle Knoten der Zeitspiele mit Fundstelle, wie `namedNodes` in roomChecks.ts */
export const timingNodes = ({ timings }: Pick<Room3D, "timings">) => Object.entries(timings).flatMap(([id, view]) => nodesOf(view).map(({ node, path }) => ({ node, key: `timings.${id}`, path: `timings.${id}.${path}` })));

/** Marken, die ein Zeitspiel setzt, als Flags für `when`: welche Liste läuft oder ob gespielt wird, dazu der Fehler, den man gerade sieht */
export const timingMarks = ({ timings }: Pick<Room3D, "timings">) => Object.entries(timings).flatMap(([id, { acts }]) => ["before", "play", "solved", "boiled", ...Object.keys(acts ?? {})].map((m) => markFlag(id, m)));

type Add = (code: string, path: string, message: string) => void;

/** Bewegungen vom Typ `cycle` und ihre Phase */
const cyclesOf = ({ motions }: Room3D) => new Map(Object.entries(motions).flatMap(([name, m]) => (m.type === "cycle" ? [[name, m.phase] as const] : [])));

/** Kurven gelten nur in Phasen, die das Spiel führt (features/timing/view.ts, `enter`). Fehlt die Bewegung selbst, meldet das `checkRefs`. */
function checkKeys(room: Room3D, { keys = {}, rounds = [], quiet = [] }: TimingView, add: Add) {
  const cycles = cyclesOf(room), led = [...rounds.map((r) => r.phase), ...quiet];
  for (const name of Object.keys(keys)) {
    const phase = cycles.get(name);
    if (phase !== undefined && !led.includes(phase)) add("room3d.ref-missing", `keys.${name}`, `die Kurve wirkt nie: Ihre Phase „${phase}“ steht weder unter „rounds“ noch unter „quiet“. ${suggest(phase, led)}`);
  }
}

function checkRefs(room: Room3D, def: Pick<Room, "characters">, view: TimingView, add: Add) {
  const ref = (path: string, name: string, section: string, known: readonly string[], code = "room3d.ref-missing") => {
    if (!known.includes(name)) add(code, path, `„${name}“ steht nicht unter „${section}“. ${suggest(name, known)}`);
  };
  const phases = Object.keys(room.phases), cycles = cyclesOf(room);
  ref("view", view.view, "cameras", Object.keys(room.cameras));
  for (const name of Object.keys(view.thin ?? {})) ref(`thin.${name}`, name, "emitters", Object.keys(room.emitters));
  for (const name of Object.keys(view.keys ?? {})) ref(`keys.${name}`, name, "motions (cycle)", [...cycles.keys()]);
  view.quiet?.forEach((p, i) => ref(`quiet[${i}]`, p, "phases", phases));
  view.rounds?.forEach((r, i) => ref(`rounds[${i}].phase`, r.phase, "phases", phases));
  view.hide?.forEach((who, i) => ref(`hide[${i}]`, who, "characters", ["player", ...(def.characters ?? []).map((c) => c.character)], "room3d.actor-unknown"));
}

function checkRules(view: TimingView, timing: Timing, add: Add) {
  if (timing.kind === "call") {
    if (!view.acts) { add("room3d.timing-rounds", "rounds", "das Zeitspiel ist vom Typ „call“ und braucht „stir“ und „acts“"); return; }
    const known = Object.keys(view.acts);
    for (const { act } of timing.rounds) if (!known.includes(act)) add("room3d.timing-act", "acts", `„${act}“ aus dem Zeitspiel fehlt. ${suggest(act, known)}`);
    return;
  }
  if (timing.kind === "heat") { add("room3d.timing-rounds", "", "das Zeitspiel ist vom Typ „heat“ (Brauen), dafür gibt es im Raum noch kein Bild"); return; }
  if (view.rounds?.length !== timing.rounds.length) { add("room3d.timing-rounds", "rounds", `erwartet ${timing.rounds.length} Runden wie im Zeitspiel, gefunden ${view.rounds?.length ?? 0}`); return; }
  timing.rounds.forEach(({ slots }, i) => {
    const beats = slots.split("x").length - 1, bubbles = view.rounds![i]!.bubbles.length;
    if (beats !== bubbles) add("room3d.timing-rounds", `rounds[${i}].bubbles`, `erwartet ${beats} Blasen, eine je Schlag, gefunden ${bubbles}`);
  });
}

/** `timings`: Zeitspiele des Kerns. Ohne diese Liste prüft es nur Verweise im Raum. */
export function checkTimings({ room, origins }: ComposedRoom, def: Pick<Room, "characters">, timings?: ReadonlyMap<string, { def: Timing }>): Issue[] {
  return Object.entries(room.timings).flatMap(([id, view]) => {
    const issues: Issue[] = [], key = `timings.${id}`;
    const add: Add = (code, path, message) => void issues.push({ level: "error", code, file: origins.get(key) ?? `world3d/${room.id}/szenen.json`, path: path ? `${key}.${path}` : key, message });
    checkRefs(room, def, view, add);
    checkKeys(room, view, add);
    const timing = timings?.get(id)?.def;
    if (timing) checkRules(view, timing, add);
    else if (timings) add("room3d.timing-unknown", "", `das Zeitspiel gibt es nicht. ${suggest(id, [...timings.keys()])}`);
    return issues;
  });
}
