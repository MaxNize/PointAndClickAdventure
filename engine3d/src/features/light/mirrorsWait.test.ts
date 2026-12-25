// Zwei Räume wollen zugleich ihre erste Spiegelung, aber es gibt nur ein Ziel dafür. Niemand darf auf jemanden warten, der ruht.
// Mit dem echten Ablauf der Räume, dem echten Aufwärmen und den echten Spiegelungen, nur die Grafik fehlt.
import assert from "node:assert/strict";
import test, { type TestContext } from "node:test";
import { Group, Scene } from "three/webgpu";
import { createRoomHost } from "../../world/roomHost.ts";
import type { Stage } from "../../world/stage.ts";
import { createWarmup } from "../../world/warmup.ts";
import { createMirrors, type MirrorRoom } from "./mirrors.ts";
import { ROOMS } from "./testRooms.ts";

const SIDES = 6, tick = () => new Promise<void>((go) => setTimeout(go, 0));
/** Ein Raum fürs Licht. `sides`: schreibt jede aufgenommene Seite mit, `fails` wirft bei der ersten */
const lit = (id: string, sides: string[], level = () => 1, fails = () => false): MirrorRoom => ({
  values: { ...ROOMS[0]!, room: id, dim: undefined } as unknown as MirrorRoom["values"],
  drives: { shown: new Map(), lightLevel: level },
  shoot() { let left = SIDES; return { next() { if (fails()) throw new Error("Grafik weg"); sides.push(id); return --left > 0; } }; },
});

/** `a` steht, `b` und `c` kommen nach. Zurück kommt es, sobald `b` mitten in seiner Aufnahme steckt. */
async function halfway(t: TestContext, rooms?: number) {
  let over = false;
  t.after(() => { over = true; }); // Hinge ein Raum fest, liefen die Bilder sonst auch nach dem Test weiter.
  const scene = new Scene(), standing = new Map<string, { id: string; group: Group }>(), sides: string[] = [], mirrors = createMirrors([lit("a", sides)]);
  const stand = (id: string) => { const group = new Group(); scene.add(group); standing.set(id, { id, group }); };
  stand("a");
  const stage = { scene, rooms: standing, room: (id: string) => standing.get(id)! } as unknown as Stage;
  const warmup = await createWarmup({ stage, first: "a", compile: () => Promise.resolve(), draw() {}, reveal: () => Promise.resolve(), warmed: (id) => { const work = mirrors.first(id); return work ? [work] : []; } });
  const host = createRoomHost({
    first: "a", rings: (from) => [["a", "b", "c"].filter((id) => id !== from)], pinned: () => ["a"], budget: { megabytes: 1e6, ...(rooms ? { rooms } : {}) }, megabytes: () => 0, turn: () => (over ? new Promise(() => {}) : tick()),
    work: {
      load: () => Promise.resolve({ files: undefined, missing: false }), warm: warmup.heat, complete: () => Promise.resolve(true),
      *build(id) { stand(id); mirrors.enter(lit(id, sides)); yield "steht"; }, free(id) { mirrors.leave(id); standing.delete(id); },
    },
  });
  sides.length = 0;
  while (sides.length < 2) await tick();
  assert.deepEqual([sides, host.phase("b")], [["b", "b"], "warming"]);
  return { host, sides };
}
const soon = (work: Promise<unknown>, what: string) => { let timer: NodeJS.Timeout; return Promise.race([work, new Promise((_, fail) => { timer = setTimeout(() => fail(new Error(`${what} kommt nie`)), 1000); })]).finally(() => clearTimeout(timer)); };

test("FA-E-31: Ruht ein Raum mitten in seiner Aufnahme, wird der Raum hinter der Tür trotzdem bereit, danach auch der andere", async (t) => {
  const { host, sides } = await halfway(t);
  await soon(host.want("c"), "„c“");
  assert.deepEqual([host.ready("c"), sides], [true, [...Array<string>(SIDES).fill("b"), ...Array<string>(SIDES).fill("c")]]);
  await soon(host.done, "„b“");
  assert.deepEqual([host.ready("b"), sides.length], [true, 2 * SIDES], "keine Seite entsteht zweimal");
});

test("FA-E-31: Geht ein Raum mitten in seiner Aufnahme, gibt er das Ziel frei, und der nächste wird bereit", async (t) => {
  const { host, sides } = await halfway(t, 2);
  await soon(host.want("c"), "„c“");
  assert.deepEqual([host.ready("c"), host.phase("b"), sides.filter((id) => id === "c").length], [true, "empty", SIDES]);
});

test("FA-E-31: Ruht die Nachführung wegen eines Raumwechsels, macht der wartende Raum ihre Aufnahme fertig", () => {
  const sides: string[] = [];
  let level = 1;
  const mirrors = createMirrors([lit("a", sides, () => level), lit("b", sides)]), first = mirrors.first("a")!;
  while (first.next());
  level = 0;
  for (sides.length = 0; !sides.length;) mirrors.update("a");
  mirrors.pause(true);
  const work = mirrors.first("b")!;
  for (let i = 0; i < 3 * SIDES && work.next(); i++);
  assert.deepEqual([sides.filter((id) => id === "a").length, sides.filter((id) => id === "b").length], [SIDES, SIDES]);
});

test("FA-E-31: Scheitert eine Aufnahme, bleibt das Ziel nicht belegt", () => {
  const sides: string[] = [], mirrors = createMirrors([lit("a", sides, undefined, () => true), lit("b", sides)]);
  assert.throws(() => mirrors.first("a")!.next(), /Grafik weg/);
  const work = mirrors.first("b")!;
  for (let i = 0; i < 3 * SIDES && work.next(); i++);
  assert.equal(sides.length, SIDES);
});
