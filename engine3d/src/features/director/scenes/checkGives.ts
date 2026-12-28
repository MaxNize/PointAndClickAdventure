// Übergaben (`gives`, FA-E-41): Gibt es Gegenstand und Figuren, und stehen Geber und Nehmer nah genug beieinander?
import { evalCondition } from "@engine/core/state/conditions.ts";
import { markFlag, type Give, type Scene } from "../../../world/sceneSchema.ts";
import { inRoom, type Ctx } from "./check.ts";
import { effectsIn, spots, type Spot } from "./checkTimes.ts";
import { checkEver } from "./checkNever.ts";
import { flowsOf, markTime, type Flow, type FlowEvent } from "./flow.ts";
import { handsOf, meetingAt } from "./gives/pass.ts";
import { activeOf, placeAt } from "./plays/walk.ts";

/** Bis zu diesem Abstand (m) von Mitte zu Mitte greifen beide Hände zu. Darüber reichen die Arme nicht. */
const APART = 0.85;
type Part = { on: Scene["on"]; id: string; scene: Scene | undefined };
type Passing = Give & Required<Pick<Give, "to">> & { given: NonNullable<Give["given"]> };

/** Ablauf samt den Flags, die Marken seiner Szene setzen */
function withMarks({ id, scene }: Part, flow: Flow): Flow {
  const marks = Object.keys(scene?.marks ?? {}).flatMap((m): FlowEvent[] => { const t = markTime(scene!, m, flow); return t === undefined ? [] : [{ t, kind: "set", name: markFlag(id, m) }]; });
  return { ...flow, events: [...flow.events, ...marks].sort((a, b) => a.t - b.t) };
}
/** Alle Orte eines Weges, alle 5 cm einer */
const alongWay = (points: readonly (readonly [number, number, ...unknown[]])[]): Spot[] => points.flatMap(([x, z], i): Spot[] => {
  const [px, pz] = points[i - 1] ?? [x, z], n = Math.max(1, Math.ceil(Math.hypot(x - px, z - pz) / 0.05));
  return Array.from({ length: n }, (_, k) => [px + ((x - px) * (k + 1)) / n, pz + ((z - pz) * (k + 1)) / n]);
});

/** Orte, an denen jemand `t` Sekunden nach Beginn stehen kann. Führt ihn die Szene, zählt ihr Weg, sonst sein Platz im Kern. */
function placesOf(who: string, part: Part, flow: Flow, t: number, places: (who: string) => ReturnType<typeof spots>): Spot[] {
  const plays = (part.scene?.plays ?? []).flatMap((p) => (p.do === "figure" && p.who === who ? [p] : []));
  if (plays.length === 0) return places(who)(flow.events.filter((e) => e.kind === "walk" && e.t <= t));
  // Im Gespräch bestimmt der Spieler das Tempo. Dann kann die Figur überall auf ihrem Weg sein.
  if (part.on === "dialog" || flow.open) return plays.flatMap((p) => alongWay(p.points));
  const since = (mark?: string) => { const from = markTime(part.scene!, mark, flow); return from === undefined || from > t ? undefined : t - from; }, play = activeOf(plays, since), [x, z] = placeAt(play, since(play.mark) ?? -1);
  return [[x, z]];
}

/** Kleinster Abstand bei der Übergabe in diesem Teil, `undefined`: Hier findet sie nicht statt oder ein Ort ist unbekannt. */
function apartIn(give: Passing, part: Part, ctx: Ctx): number | undefined {
  const flows = flowsOf(ctx.content, part.on, part.id), places = (who: string) => spots(ctx.content, ctx.room.id, who, flows);
  const all = flows.map((f) => withMarks(part, f)).flatMap((flow) => {
    const t = markTime({ marks: { given: { when: give.given } } }, "given", flow);
    if (t === undefined || flow.events.some((e) => e.kind === "room" && e.t <= t)) return [];
    const at = Math.min(t + meetingAt(handsOf(give)), Math.max(t, flow.t)), [from, to] = [give.from, give.to].map((who) => placesOf(who, part, flow, at, places));
    return from!.flatMap(([x, z]) => to!.map(([x2, z2]) => Math.hypot(x2 - x, z2 - z)));
  });
  return all.length ? Math.min(...all) : undefined;
}

/** Sequenzen und Gespräche, die in diesem Raum spielen: seine Szenen und was er selbst startet, auch über Handlungszähler und Waagen. Startet etwas davon eine Szene, zählt nur diese. */
function partsOf({ room, content }: Ctx): Part[] {
  const scenes = Object.entries(room.scenes).map(([id, scene]): Part => ({ on: scene.on, id, scene }));
  const started = effectsIn(content.rooms.get(room.id)!.def, content).flatMap((e): Part[] => (e.type === "startCutscene" ? [{ on: "cutscene", id: e.cutscene, scene: undefined }] : e.type === "startDialog" ? [{ on: "dialog", id: e.dialog, scene: undefined }] : []));
  const shows = ({ on, id }: Part) => room.scenes[id] !== undefined || flowsOf(content, on, id).some((f) => f.events.some((e) => e.kind === "run" && room.scenes[e.name]));
  return [...scenes, ...started.filter((p) => !shows(p))];
}

/** `scene.give-far`, nur wo beide Orte aus den Daten bekannt sind. Gilt `given` schon ohne jedes Flag, gibt es keinen Augenblick der Übergabe. */
function checkApart(name: string, give: Passing, ctx: Ctx) {
  if (evalCondition(give.given, { flags: new Set(), inventory: new Map() })) return;
  for (const part of partsOf(ctx)) {
    const apart = apartIn(give, part, ctx);
    if (apart === undefined || apart <= APART) continue;
    ctx.add("scene.give-far", `gives.${name}`, `in „${part.id}“ stehen „${give.from}“ und „${give.to}“ bei der Übergabe ${apart.toFixed(2)} m auseinander. Die Arme reichen bis ${APART} m, gut sind 0,7 bis 0,8 m. Eine Figur näher stellen oder mit „figure“ heranführen`);
    return;
  }
}
/** Ein Tippfehler im Flag oder Gegenstand bliebe sonst stumm: Der Gegenstand wäre nie zu sehen oder bliebe beim Geber. */
function checkConditions(name: string, { held, offers, given, stowed, raise }: Give, ctx: Ctx) {
  for (const [field, when] of Object.entries({ held, offers, given, stowed, "raise.when": raise?.when })) if (typeof when === "object") checkEver(when, `gives.${name}.${field}`, ctx);
}
const passes = (give: Give): give is Passing => give.to !== undefined && give.given !== undefined;

export function checkGives(ctx: Ctx) {
  const { room, nodes, people, add, open } = ctx;
  for (const [name, give] of Object.entries(room.gives)) {
    const { asset, from, to } = give;
    for (const [field, who] of Object.entries({ from, ...(to !== undefined && { to }) })) inRoom(who, `gives.${name}.${field}`, ctx);
    checkConditions(name, give, ctx);
    if (passes(give) && people.includes(give.from) && people.includes(give.to)) checkApart(name, give, ctx);
    if (room.assets.some((a) => a.id === asset)) add("scene.give-twice", `gives.${name}.asset`, `„${asset}“ steht auch unter „assets“ in base.json. Dort streichen, sonst gibt es den Gegenstand zweimal und er zählt zum gebackenen Licht`);
    else if (nodes && !nodes.has(asset)) open("scene.target-missing", `gives.${name}.asset`, `„${asset}“ ist noch nicht gebaut, bis dahin steht dort ein Graukasten`);
  }
}
