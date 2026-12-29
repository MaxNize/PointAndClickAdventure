// Jede Zwischensequenz aus Demo, Prolog und Kapitel 1 mit ihren echten Räumen (FA-E-41): Wird sie übersprungen und kommt der Raum
// ans Ziel (`stage.catchUp`), kommt danach nichts mehr nach. Wann das gilt, prüft features/director/skipScenes.test.ts. Ohne Modelle, jeder Clip gilt als 5 s lang. Was dauernd läuft (Räder, Pendel, Flackern, Schleifen),
// zählt nicht mit.
import assert from "node:assert/strict";
import test from "node:test";
import type { ContentIndex } from "@engine/core/content/load.ts";
import type { WorldState } from "@engine/core/state/conditions.ts";
import { readGauge } from "@engine/core/state/gauges.ts";
import { GAMES } from "../../tools/lib/games.mjs";
import { createRoomDrives, type RoomDrives } from "./drives.ts";
import { loadGame } from "./loadGame.ts";
import type { Room3D } from "./schema.ts";

type Change = { set: Set<string>; clear: Set<string>; got: Set<string>; lost: Set<string> };
/** Alles, was eine Sequenz am Spielstand ändert, samt Sequenzen und Gesprächen darin */
function changeOf(content: ContentIndex, id: string): Change {
  const change: Change = { set: new Set(), clear: new Set(), got: new Set(), lost: new Set() }, seen = new Set<string>();
  const into = (key: string, steps: unknown) => { if (!seen.has(key)) { seen.add(key); walk(steps); } };
  const kinds: Record<string, (e: Record<string, string>) => void> = {
    setFlag: ({ flag }) => { change.set.add(flag!); change.clear.delete(flag!); }, clearFlag: ({ flag }) => { change.clear.add(flag!); change.set.delete(flag!); },
    addItem: ({ item }) => change.got.add(item!), removeItem: ({ item }) => change.lost.add(item!),
    startCutscene: ({ cutscene }) => into(`c:${cutscene}`, content.cutscenes.get(cutscene!)), startDialog: ({ dialog }) => into(`d:${dialog}`, content.dialogs.get(dialog!)),
  };
  const walk = (value: unknown): void => {
    if (typeof value !== "object" || value === null) return;
    const { type } = value as { type?: unknown };
    if (typeof type === "string") kinds[type]?.(value as Record<string, string>);
    for (const part of Object.values(value)) walk(part);
  };
  into(`c:${id}`, content.cutscenes.get(id));
  return change;
}
const minus = (all: Iterable<string>, less: ReadonlySet<string>) => [...all].filter((x) => !less.has(x));
const stateOf = (flags: Iterable<string>, items: Iterable<string>): WorldState => ({ flags: new Set(flags), inventory: new Map([...items].map((i) => [i, 1])) });

/** Leuchten ohne Puls und Flackern, sonst stünde es nie */
const steady = (world: Room3D): Room3D => JSON.parse(JSON.stringify(world), (key, value) => (key === "pulse" || key === "flicker" ? undefined : value)) as Room3D;
/** Was vom Raum zu sehen ist und stehen müsste */
function seen(world: Room3D, drives: RoomDrives) {
  const turning = new Set(Object.values(world.motions).flatMap((m) => (["spin", "geared", "cycle", "sway"].includes(m.type) ? [m.node] : [])));
  const offsets = [...drives.offsets].filter(([node]) => !turning.has(node)).map(([node, o]) => [node, Object.values(o)] as const);
  const out: Record<string, number | readonly number[]> = {
    ...Object.fromEntries(offsets), ...Object.fromEntries([...drives.liquids].map(([name, l]) => [`liquid ${name}`, Object.values(l)])),
    ...Object.fromEntries(Object.keys(world.lights).map((name) => [`light ${name}`, drives.lightLevel(name, true)])),
    ...Object.fromEntries(drives.clips.filter((c) => c.mode !== "loop").map((c) => [`clip ${c.asset}/${c.clip}`, c.time])),
  };
  for (const map of ["shown", "glow", "moods", "changed"] as const) for (const [name, v] of drives[map]) out[`${map} ${name}`] = v;
  return new Map(Object.entries(out).map(([k, v]) => [k, [v].flat().map((x) => Math.round(x * 1e6) / 1e6 + 0).join()]));
}

/** Räume, in denen nach dem Überspringen von `id` noch etwas nachkommt, mit dem, was es ist */
function late(content: ContentIndex, worlds: ReadonlyMap<string, Room3D>, id: string, flags: ReadonlySet<string>, how: { arrive?: boolean }): Map<string, string[]> {
  const { set, clear, got, lost } = changeOf(content, id), out = new Map<string, string[]>();
  // Zweimal: am Anfang des Spiels, und wenn sonst schon alles geschehen ist. Manche Teile hängen an mehreren Flags.
  for (const before of [[...clear], [...clear, ...minus(flags, set)]]) for (const world of worlds.values()) {
    const def = content.rooms.get(world.id)!.def, marks = Object.values(world.scenes).flatMap((s) => Object.keys(s.marks ?? {}).map((m) => `szene.${id}.${m}`));
    const drives = createRoomDrives(world, def, undefined, () => 5, undefined, (name, state) => readGauge(content, state, name));
    const after = stateOf([...minus(before, clear), ...set], got);
    drives.sync(stateOf(before, lost), { snap: true });
    drives.sync(stateOf([...before, `szene.${id}`, ...marks], lost)); drives.update(0.4);
    drives.sync(after); drives.sync(after, how);
    const there = seen(world, drives);
    for (let i = 0; i < 40; i++) drives.update(0.5);
    const more = [...seen(world, drives)].filter(([k, v]) => there.get(k) !== v).map(([k]) => k);
    if (more.length) out.set(world.id, [...new Set([...(out.get(world.id) ?? []), ...more])]);
  }
  return out;
}

/** Diese Räume ändern sich in Sequenzen über Sekunden. Kommt hier einer ohne `arrive` nicht vor, prüft der Test nichts mehr. */
const MOVING = { demo: ["buehne", "foyer"], kapitel1: ["lehrsaal", "tore", "zimmer"] };
for (const game of ["demo", "kapitel1"] as const) test(`FA-E-41: Nach jeder übersprungenen Sequenz steht jeder Raum still, ${game === "demo" ? "Demo" : "Prolog und Kapitel 1"}`, () => {
  const { content, worlds: all } = loadGame(GAMES[game]), worlds = new Map([...all].map(([id, w]) => [id, steady(w)])), ids = [...content.cutscenes.keys()];
  const flags = new Set([...JSON.stringify([...content.rooms.values(), ...content.cutscenes.values(), ...content.dialogs.values()]).matchAll(/"flag":"([^"]+)"/g)].map((m) => m[1]!));
  assert.ok(ids.length > 3 && flags.size > 10);
  if (game === "kapitel1") assert.ok(ids.some((id) => id.startsWith("r08-")), "auch die Szenen mit der Waage");
  const lateIn = (how: { arrive?: boolean }) => ids.flatMap((id) => [...late(content, worlds, id, flags, how)].map(([room, what]) => ({ room, text: `${id}: in ${room} kommt noch ${what.slice(0, 5).join(", ")}` })));
  assert.deepEqual(lateIn({ arrive: true }).map((l) => l.text), []);
  const without = new Set(lateIn({}).map((l) => l.room));
  assert.deepEqual(MOVING[game].filter((room) => !without.has(room)), [], `ohne Überspringen kommt etwas nach in: ${[...without].join(", ")}`);
});
