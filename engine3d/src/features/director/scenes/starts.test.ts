// Das Flag eines späteren Kapitels in einer geerbten Szene (FA-E-41, FA-E-52): Es zählt am Ende nur, wenn die Szene dann noch starten kann.
import assert from "node:assert/strict";
import test from "node:test";
import { emptyContentIndex, type ContentIndex } from "@engine/core/content/load.ts";
import type { Condition, Dialog, Effect, Room } from "@engine/core/schema/index.ts";
import { joinContent } from "../../../world/layer.ts";
import { composeRooms } from "../../../world/room3d.ts";
import { checkScenes } from "./check.ts";

const TWO = "k2.begonnen", THREE = "k3.begonnen", GO: Effect = { type: "startCutscene", cutscene: "abgang" }, TALK: Effect = { type: "startDialog", dialog: "streit" };
const flag = (name: string): Effect => ({ type: "setFlag", flag: name }), look: Effect[] = [{ type: "say", text: "Aha." }];
const when = (name: string, then: Effect[], other?: Effect[]): Effect => ({ type: "if", cond: { flag: name }, then, ...(other && { else: other }) });
const mother = (x: number, visibleIf?: Condition, talk?: Effect[]) => ({ character: "mutter", x, y: 300, facing: "front", walkTo: { x: 600, y: 450 }, visibleIf, verbs: { look, ...(talk && { talk }) } });
const spot = (use: Effect[]) => ({ name: "Glocke", walkTo: { x: 100, y: 450 }, verbs: { look, use } });
/** Die Mutter geht nach 2 m. */
const WALK = [{ do: "figure", who: "mutter", points: [[3, 1.5], [2, 1.5]], speed: 1, go: [[0, 3]] }];
const FILE = "content/rooms/stube/room.json";

type Own = { onEnter?: Effect[]; hotspots?: object; talk?: Effect[] };
type Case = { below?: Own; /** Kapitel 2 */ two?: Own; /** Kapitel 3, ohne Angabe gibt es keines */ three?: Own; steps?: Effect[]; effects?: Effect[]; plays?: object[]; more?: (content: ContentIndex) => void; sinces?: readonly string[] };
/** Die Stube aus Kapitel 1 mit den Schichten darüber, zusammengesetzt wie im Spiel */
function joined({ onEnter, talk, hotspots = {} }: Own, layers: readonly (readonly [since: string, own: Own])[]): Room {
  const room = { schemaVersion: 1, id: "stube", name: "Stube", walkable: { outer: [[0, 0], [900, 0], [900, 600]] }, depth: { far: { y: 0, scale: 1 }, near: { y: 600, scale: 1 } }, spawns: { start: { x: 400, y: 400, facing: "front" } }, hotspots, onEnter, characters: [mother(600, { not: { flag: "weg" } }, talk)] };
  return layers.reduce((base, [since, own]) => {
    const { talk: talks, ...rest } = own, { files, errors } = joinContent(base, { [FILE]: { schemaVersion: 1, id: "stube", characters: [mother(600, undefined, talks)], ...rest } }, { since, start: { flags: [], inventory: [] } });
    assert.deepEqual(errors, []);
    return files;
  }, { [FILE]: room } as Record<string, unknown>)[FILE] as Room;
}
/** Nach „abgang“ (Kapitel 1) ist die Mutter bei x = 3 m weg, die Szene führt sie nach 2 m. Kapitel 2 stellt sie wieder zu 3 m. */
function found({ below = {}, two = {}, three, steps = [], effects = [GO], plays = WALK, more = () => {}, sinces = three ? [TWO, THREE] : [TWO] }: Case): string[] {
  const content = { ...emptyContentIndex(), game: { player: "vita", text: { minMs: 1500, msPerChar: 70 } } } as unknown as ContentIndex;
  content.rooms.set("stube", { def: joined(below, [[TWO, two], ...(three ? [[THREE, three] as const] : [])]), file: FILE, svg: "" });
  content.cutscenes.set("abgang", { schemaVersion: 1, id: "abgang", steps: [{ type: "wait", ms: 4000 }, flag("weg"), { type: "wait", ms: 4000 }, ...steps] });
  content.dialogs.set("streit", { schemaVersion: 1, id: "streit", start: "a", nodes: { a: { lines: [{ speaker: "mutter", text: "Raus!" }], options: [{ id: "ja", text: "Ja", next: "b" }] }, b: { lines: [{ speaker: "mutter", text: "Gut." }], effects } } } as Dialog);
  more(content);
  const { rooms, issues } = composeRooms({
    "world3d/stube/base.json": { schemaVersion: 1, id: "stube", frame: { position: [0, 0, 0], rotationY: 0, height: 3 }, assets: [{ id: "tuer" }], doors: { "hotspot-tuer": { asset: "tuer", leaf: 90 } } },
    "world3d/stube/szenen.json": { schemaVersion: 1, scenes: { abgang: { on: "cutscene", back: 0, shots: [{ path: [{ t: 0, position: [2, 1.5, 5], target: [2, 1.2, 0], fov: 30 }] }], plays } } },
  });
  assert.deepEqual(issues, []);
  return checkScenes(rooms, content, { sinces }).map((i) => `${i.code} ${i.path}`);
}
const JUMP = ["scene.end-jump scenes.abgang.plays[0].points"], bell = { "hotspot-glocke": spot([GO]) };

test("FA-E-41, FA-E-52: Startet eine Szene nur vor Kapitel 2, zählt dessen Platz am Ende nicht", () => {
  const cases: Record<string, Case> = {
    "beim Betreten": { below: { onEnter: [GO] } }, "Kapitel 2 nimmt sein Flag vorher zurück": { two: { onEnter: [{ type: "clearFlag", flag: TWO }, GO] } }, "an der Figur": { below: { talk: [GO] } }, "am Klickziel, das im Kapitel fehlt": { below: { hotspots: bell } },
    "am Klickziel mit neuen Verben": { below: { hotspots: bell }, two: { hotspots: { "hotspot-glocke": { verbs: { look, use: look } } } } },
    "über ein Gespräch": { below: { talk: [TALK] } }, "über ein Gespräch, das im Kapitel anders weitergeht": { below: { talk: [TALK] }, two: { talk: [TALK] }, effects: [when(TWO, look, [GO])] },
  };
  for (const [name, one] of Object.entries(cases)) {
    assert.deepEqual(found(one), [], name);
    assert.deepEqual(found({ ...one, sinces: [] }), JUMP, `${name}, ohne die Schichten zu kennen`);
  }
});

test("FA-E-41, FA-E-52: scene.end-jump bleibt, wenn die Szene in Kapitel 2 noch starten kann", () => {
  const below = { onEnter: [GO] }, hotspots = { "hotspot-glocke": {} };
  const cases: Record<string, Case> = {
    "Klickziel ohne neue Verben": { below: { hotspots: bell }, two: { hotspots } }, "eine von zwei Startstellen": { below: { ...below, hotspots: bell }, two: { hotspots } },
    "Kapitel 2 startet sie selbst": { below, two: { onEnter: [GO] } }, "über ein Gespräch, das Kapitel 2 startet": { below: { talk: [TALK] }, two: { talk: [TALK] } },
    "Kapitel 2 beginnt davor": { below: { onEnter: [flag(TWO), GO] } }, "Kapitel 2 beginnt in der Szene": { below, steps: [flag(TWO)] },
    "Kapitel 2 beginnt in einem Gespräch davor": { below: { onEnter: [TALK, GO] }, effects: [flag(TWO)] },
    "Kombination zweier Gegenstände": { below, more: ({ items }) => void items.set("a", { def: { combine: { b: [GO] } }, file: "" } as never) },
    "keine Startstelle bekannt": {},
  };
  for (const [name, one] of Object.entries(cases)) assert.deepEqual(found(one), JUMP, name);
});

test("FA-E-41, FA-E-52: Startet ein Zähler, eine Sanduhr, eine Runde oder ein Brett die Szene, bleibt das Flag offen", () => {
  const defs = { counters: { stations: 1, arrived: [GO] }, clocks: { elapsed: [GO] }, rounds: { rule: "walk", path: [], tasks: {}, bell: { after: 1 }, onTime: [], late: [GO] }, boards: { pieces: {}, places: [], solved: [GO], wrong: [] }, scales: { values: {}, balanced: [GO], tooMuch: [] } };
  for (const [kind, def] of Object.entries(defs)) assert.deepEqual(found({ below: { onEnter: [GO] }, more: (content) => void (content as unknown as Record<string, Map<string, object>>)[kind]!.set("x", { def, file: "" }) }), JUMP, kind);
});

test("FA-E-41, FA-E-52: Bei drei Schichten zählt jede für sich", () => {
  const hotspots = { "hotspot-glocke": {} }, below = { hotspots: bell }, gone = { "hotspot-glocke": { verbs: { look, use: look } } };
  assert.deepEqual(found({ below, three: {} }), [], "nur in Kapitel 1");
  assert.deepEqual(found({ below, two: { hotspots: gone }, three: { hotspots } }), [], "Kapitel 2 ersetzt die Verben, Kapitel 3 erbt sie");
  assert.deepEqual(found({ below, two: { hotspots }, three: {} }), JUMP, "noch in Kapitel 2");
});

test("FA-E-41, FA-E-52: Auch bei Türen zählt am Ende nur, was in dem Kapitel gelten kann", () => {
  const plays = [{ do: "door", door: "tuer", open: [[0, 0], [2, 1]] }], steps = [when(TWO, [], [{ type: "endGame" }])], door = ["scene.end-jump scenes.abgang.plays[0].open"];
  assert.deepEqual(found({ below: { onEnter: [GO] }, plays, steps }), [], "danach endet das Spiel, die offene Tür fällt nicht zu");
  assert.deepEqual(found({ below: { hotspots: bell }, two: { hotspots: { "hotspot-glocke": {} } }, plays, steps }), door);
});
