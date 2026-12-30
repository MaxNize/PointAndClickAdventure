// Nur für Tests: eine Sitzung wie nach dem Öffnen der Seite, auf Wunsch mit laufendem Kern der Demo.
import { setMaxListeners } from "node:events";
import type { TestContext } from "node:test";
import type { SavedState } from "@engine/core/schema/state.ts";
import type { Chapter } from "../../world/chapters.ts";
import { createTitleGate } from "../../ui/title/gate.ts";
import { content, newRuntime } from "../../world/testWorld.ts";
import { setBeginning, startsAnew } from "../beginning.ts";
import { readGameOptions } from "../options.ts";
import { createRuntimeHost } from "../runtimeHost.ts";
import type { RecordResult } from "./record.ts";
import { createSession } from "./session.ts";
import { slotKey, type Slot } from "./slots.ts";
import { memoryStorage, recordOf } from "./testing.ts";

const spawn = Object.values(content.rooms.get("galerie")!.def.spawns)[0]!;
export const STATE: SavedState = { schemaVersion: 1, room: "galerie", player: { x: spawn.x, y: spawn.y, facing: "left" }, inventory: [], flags: [] };
export const saved = (state: Partial<SavedState> = {}, more = {}) => JSON.stringify({ ...recordOf({ ...STATE, ...state }), ...more });

export type Setup = { slots?: Partial<Record<Slot, string>>; search?: string; order?: string; known?: boolean; given?: RecordResult; /** Kapitel eines durchgehenden Spiels */ chapters?: readonly Chapter[]; /** Zeichen, die in den Speicher passen */ limit?: number; /** Der Browser gibt keinen Speicher heraus. */ blocked?: boolean };
export function open({ slots = {}, search = "", order, known = true, given, chapters, limit, blocked = false }: Setup = {}) {
  const storage = memoryStorage(Object.fromEntries(Object.entries(slots).map(([slot, text]) => [slotKey("demo", slot as Slot), text])), limit);
  const tab = memoryStorage(order === undefined ? {} : { "kabinett3d.auftrag.demo": order }), gate = createTitleGate(0);
  let reloads = 0;
  const session = createSession({ game: { id: "demo", chapter: "Demo" }, build: "test", players: ["lio", "vita"], options: readGameOptions(search), contentOf: () => (known ? content : undefined), storage: blocked ? undefined : storage, tab, gate, given, chapters, reload: () => { reloads++; } });
  return { session, storage, tab, gate, get reloads() { return reloads; } };
}
/** Eine laufende Sitzung mit dem, was das Pausenmenü sieht */
export function pausing(setup: Setup) {
  const page = playing(setup), shelf = page.session.shelf({ ctx: { host: page.host }, player: { value: "lio" } } as never)!;
  return { ...page, get reloads() { return page.reloads; }, shelf };
}
export const quiet = (t: TestContext) => { for (const level of ["warn", "info"] as const) t.mock.method(console, level, () => {}); };

export const events = new EventTarget();
setMaxListeners(0, events);
/** Eine Sitzung mit laufendem Kern. `pass` rechnet Bilder zu 50 ms. Mit `chapters` beginnt der Kern wie im Spiel mit dem Stand der Sitzung. */
export function playing(setup: Setup) {
  Object.assign(globalThis, { addEventListener: events.addEventListener.bind(events), document: Object.assign(new EventTarget(), { hidden: true }) });
  const page = open(setup), host = createRuntimeHost(newRuntime("galerie")), frames = new Set<(t: { dt: number }) => void>();
  const autosave = page.session.attach({ ctx: { host }, onFrame: (l: (t: { dt: number }) => void) => { frames.add(l); return () => {}; }, player: { value: "lio" } } as never)!;
  const { state: from, opens } = page.session, chained = setup.chapters !== undefined, handOver = page.session.handOver({ ctx: { host }, player: { value: "lio" } } as never);
  if (chained && from) setBeginning(host.runtime, { flags: [], items: [], saved: from }, undefined);
  if (chained && startsAnew({ ...(from && { saved: from }), opens })) host.runtime.start();
  autosave.arm();
  const at = (slot: Slot) => page.storage.map.get(slotKey("demo", slot));
  return { ...page, get reloads() { return page.reloads; }, host, at, handOver, pass(seconds: number) { for (let i = 0; i < seconds * 20; i++) { host.frame(50); for (const l of frames) l({ dt: 0.05 }); } } };
}
