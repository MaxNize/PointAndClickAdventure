// Eröffnung, die wirft oder ihren Platz am Kamerapult vergisst: Das Spiel beginnt trotzdem, mit der Folgekamera und voller
// Belichtung. Läuft über `startOpening` mit dem echten Titel und dem echten Pult, nur die Seite ist nachgestellt.
import assert from "node:assert/strict";
import test, { type TestContext } from "node:test";
import { Vector3 } from "three";
import { createRuntimeHost } from "../../app/runtimeHost.ts";
import { createTitleGate, titleGate } from "../../ui/title/gate.ts";
import type { WorldContext } from "../../world/context.ts";
import type { Opening } from "../../world/gameExtras.ts";
import { newRuntime } from "../../world/testWorld.ts";
import { createDesk, type Desk, ownSeats, type Shot } from "./desk.ts";
import { startOpening } from "./opening.ts";
import { guardOpening } from "./openingGuard.ts";

const later = () => new Promise((r) => setTimeout(r, 5));
const at = (x: number, exposure = 1): Shot => ({ position: new Vector3(x, 0, 0), target: new Vector3(), fov: 30, exposure });
const HOME = at(0), FILM = at(10, 0), OTHER = at(5);

/** Ein Bild wie in index.ts */
const frameOf = (guard: Opening, desk: Desk) => (dt = 0.1) => { guard.update(dt); const { position, exposure } = desk.update(dt); guard.draw?.(); return [+position.x.toFixed(2), exposure]; };

/** `openWith` gibt ein Versprechen, das nur `end` erfüllt. */
function film(own: (desk: Desk) => Partial<Opening>) {
  const desk = createDesk(() => HOME), seats = ownSeats(desk, () => HOME), gate = createTitleGate(0), host = createRuntimeHost(newRuntime()), run = Promise.withResolvers<void>();
  const root = { dataset: {} as DOMStringMap }, opening: Opening = { update() {}, dispose() {}, ...own(seats.desk) };
  gate.openWith(() => run.promise);
  gate.ready();
  const guard = guardOpening(opening, { gate, host, seats, page: new EventTarget(), root });
  gate.enter();
  return { desk, gate, host, root, frame: frameOf(guard, desk), guard, end: async () => { run.resolve(); await gate.entered; } };
}

for (const broken of ["update", "draw"] as const) test(`FA-E-38: wirft \`${broken}\` der Eröffnung, meldet der Schirm es einmal, räumt sie ab und das Spiel beginnt`, async (t: TestContext) => {
  const log = t.mock.method(console, "error", () => {});
  let calls = 0, disposed = 0;
  const game = film((desk) => {
    desk.claim("film", 30).cut(() => { assert.equal(disposed, 0, "das Pult fragt nach dem Abräumen nicht mehr nach dem Bild"); return FILM; });
    return { [broken]() { if (++calls === 2) throw new Error("kaputt"); }, dispose() { disposed++; } };
  });
  assert.deepEqual([game.frame(), game.host.held], [[10, 0], true]);
  game.frame();
  assert.deepEqual(game.frame(), [0, 1], "die Folgekamera führt wieder, das Bild ist nicht mehr schwarz");
  await game.gate.entered;
  await later();
  game.frame();
  assert.deepEqual([game.gate.view.phase, game.host.held, game.root.dataset.hideUi, calls, disposed], ["gone", false, undefined, 2, 1]);
  assert.deepEqual(log.mock.calls.map((c) => String(c.arguments[0]).split(":")[0]), ["title.opening-failed"]);
  game.guard.dispose();
  assert.equal(disposed, 1);
});

for (const [when, good] of [["gleich", 0], ["mitten in der Fahrt", 2]] as const) test(`FA-E-38: wirft die Bildfunktion der Eröffnung ${when}, steht noch ein Bild lang das letzte gute, dann beginnt das Spiel`, async (t: TestContext) => {
  const log = t.mock.method(console, "error", () => {});
  let calls = 0;
  const game = film((desk) => { const claim = desk.claim("film", 30); return { update() { if (!calls) claim.cut(() => { if (calls++ >= good) throw new Error("kaputt"); return FILM; }); } }; });
  assert.deepEqual(game.frame(), good ? [10, 0] : [0, 1]);
  if (good) assert.deepEqual(game.frame(), [10, 0], "das letzte gute Bild");
  const asked = calls;
  assert.deepEqual(game.frame(), [0, 1]);
  await game.gate.entered;
  await later();
  assert.deepEqual([game.gate.view.phase, game.host.held, calls, log.mock.callCount()], ["gone", false, asked, 1]);
});

test("FA-E-37: eine vergessene Kamera gibt die Engine am Ende frei, der Platz einer anderen Szene bleibt, und Nachzügler bekommen keinen", async () => {
  let own!: Desk;
  const game = film((desk) => { own = desk; desk.claim("film", 30).cut(FILM); return {}; });
  assert.deepEqual(game.frame(), [10, 0]);
  const other = game.desk.claim("szene", 20);
  other.cut(OTHER);
  await game.end();
  assert.deepEqual([game.frame(), game.desk.owner, other.active], [[5, 1], "szene", true]);
  own.claim("nachzügler", 30).cut(FILM);
  assert.deepEqual([game.frame(), game.desk.owner], [[5, 1], "szene"]);
  other.release(0);
  assert.deepEqual(game.frame(), [0, 1]);
});

test("FA-E-37: hat die Eröffnung ihre Kamera schon weich freigegeben, läuft diese Rückfahrt zu Ende", async () => {
  const game = film((desk) => { const claim = desk.claim("film", 30); claim.cut(FILM); return { draw() { claim.release(1); } }; });
  game.frame();
  await game.end();
  const way = Array.from({ length: 10 }, () => game.frame()[0]!);
  assert.ok(way[0]! > 9 && way[4]! > 4 && way[4]! < 6, way.join());
  assert.equal(way.at(-1), 0);
});

test("FA-E-37: die Eröffnung eines Spiels bekommt ihr eigenes Pult, am Ende sind ihre Plätze frei", async (t) => {
  const { window, location, document } = globalThis;
  Object.assign(globalThis, { window: new EventTarget(), location: { search: "" }, document: { documentElement: { dataset: {} } } });
  t.after(() => Object.assign(globalThis, { window, location, document }));
  const desk = createDesk(() => HOME), run = Promise.withResolvers<void>();
  const guard = startOpening((_, own) => { titleGate.openWith(() => { own.claim("film", 30).cut(FILM); return run.promise; }); return { update() {}, dispose() {} }; },
    { host: createRuntimeHost(newRuntime()) } as WorldContext, desk, () => HOME), frame = frameOf(guard, desk);
  titleGate.ready();
  titleGate.enter();
  assert.deepEqual(frame(), [10, 0]);
  run.resolve();
  await titleGate.entered;
  assert.deepEqual([frame(), desk.owner], [[0, 1], undefined]);
});
