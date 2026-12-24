// Übergang vom Titel ins Spiel: Solange die Eröffnung läuft, kommt nichts im Kern an, danach geht alles weiter, auch wenn sie
// mit einem Fehler abbricht. Die Klicks laufen durch die echte Eingabe (input/bindInput.ts).
import assert from "node:assert/strict";
import test, { type TestContext } from "node:test";
import { createRuntimeHost } from "../../app/runtimeHost.ts";
import { bindInput } from "../../input/bindInput.ts";
import { createTitleGate, type Opening as Way } from "../../ui/title/gate.ts";
import type { Opening } from "../../world/gameExtras.ts";
import { newRuntime } from "../../world/testWorld.ts";
import { mayWarm } from "../../world/warmup.ts";
import { CLICK_MS, guardOpening } from "./openingGuard.ts";

const NOTHING: Opening = { update() {}, dispose() {} };
const later = () => new Promise((r) => setTimeout(r, 5));

/** `page` ist das Fenster. Wie im Browser hört es jedes Ereignis vor dem Bild, und dazwischen laufen erfüllte Versprechen weiter. */
function start(own: Partial<Opening>, way: Way, during: (page: EventTarget) => void = () => {}) {
  const page = new EventTarget(), canvas = new EventTarget(), root = { dataset: {} as DOMStringMap };
  const gate = createTitleGate(0), host = createRuntimeHost(newRuntime()), sent: string[] = [];
  const guard = guardOpening({ ...NOTHING, ...own }, { gate, host, page, root });
  during(page);
  host.onCommand((c) => sent.push(c.type));
  bindInput(canvas as HTMLCanvasElement, host, () => ({ target: undefined, point: [600, 700] }) as never);
  gate.openWith(way);
  gate.ready();
  const fire = async (type: string, detail = 1) => {
    const make = () => Object.assign(new Event(type, { cancelable: true }), { button: 0, detail }), e = make();
    page.dispatchEvent(e);
    for (let i = 0; i < 10; i++) await Promise.resolve();
    if (!e.cancelBubble) canvas.dispatchEvent(make());
  };
  const press = () => fire("pointerdown"), lift = async () => { await fire("pointerup"); await fire("click"); };
  return { gate, guard, host, root, sent, canvas, fire, press, lift, click: async () => { await press(); await lift(); }, key: () => fire("click", 0) };
}

test("FA-E-38: während der Eröffnung erreicht kein Klick den Kern und die Oberfläche ist weg, danach gilt beides wieder", async () => {
  const run = Promise.withResolvers<void>(), game = start({}, (title) => { title.clear(); return run.promise; });
  assert.deepEqual([game.host.held, game.root.dataset.hideUi], [false, undefined], "auf dem Titel noch nicht");
  game.gate.enter();
  assert.deepEqual([game.gate.view.opening, game.host.held, game.root.dataset.hideUi], ["clear", true, ""]);
  await game.click();
  assert.deepEqual(game.sent, []);
  run.resolve();
  await game.gate.entered;
  await later();
  assert.deepEqual([game.host.held, game.root.dataset.hideUi], [false, undefined]);
  await game.click();
  assert.deepEqual(game.sent, ["walkTo"]);
});

for (const skip of ["pointerdown", "click"]) test(`FA-E-38: der Klick, der die Eröffnung überspringt (${skip}), kommt nicht im Spiel an, der nächste schon`, async () => {
  const run = Promise.withResolvers<void>(), game = start({}, () => run.promise, (page) => page.addEventListener(skip, () => run.resolve()));
  game.gate.enter();
  await game.press();
  await later(); // Bei `pointerdown` ist die Eröffnung vorbei, bevor die Taste hochgeht.
  assert.equal(game.gate.view.phase, skip === "pointerdown" ? "gone" : "opening");
  await game.lift();
  await later();
  assert.deepEqual([game.gate.view.phase, game.host.held, game.sent], ["gone", false, []]);
  await game.click();
  assert.deepEqual(game.sent, ["walkTo"]);
});

test("FA-E-38: nach dem Überspringen gelten Tasten sofort", async () => {
  const run = Promise.withResolvers<void>(), game = start({}, () => run.promise, (page) => page.addEventListener("pointerdown", () => run.resolve()));
  game.gate.enter();
  await game.press();
  await later();
  await game.key();
  assert.deepEqual(game.sent, ["walkTo"]);
});

test("FA-E-38: bricht die Eröffnung ab, wärmt das Spiel weiter vor, und niemand bleibt vor einer Tür stehen", async (t: TestContext) => {
  t.mock.method(console, "error", () => {});
  const run = Promise.withResolvers<void>(), game = start({}, () => run.promise), still = { active: false, waiting: false };
  const warm = (ride = still) => mayWarm(game.guard.moving!, ride);
  assert.equal(warm(), true, "auf dem Titel wärmt es vor, auch wenn die Eröffnung schon bereitsteht");
  game.gate.enter();
  assert.equal(warm(), false);
  run.reject(new Error("kaputt"));
  await game.gate.entered;
  assert.equal(warm(), true);
  await later();
  assert.equal(game.host.held, false);
});

test("FA-E-38: vor einer verschlossenen Tür wird immer vorgewärmt, in der Fahrt nie", () => {
  for (const quiet of [true, false]) {
    assert.equal(mayWarm(quiet, { active: true, waiting: true }), true);
    assert.equal(mayWarm(quiet, { active: true, waiting: false }), false);
  }
});

test("FA-E-38: verdeckt die Eröffnung alles mit eigenem Bild, bleibt die Oberfläche stehen. Abgeräumt gibt der Schirm alles frei", async () => {
  const game = start({ keepsUi: true }, () => new Promise(() => {}));
  game.gate.enter();
  assert.deepEqual([game.host.held, game.root.dataset.hideUi], [true, undefined]);
  game.guard.dispose();
  await later();
  assert.equal(game.host.held, false);
});

test("FA-E-38: nur mit `moving: false` wärmen die übrigen Räume schon während der Eröffnung vor", () => {
  for (const [moving, waits] of [[undefined, true], [true, true], [false, false]] as const) {
    const game = start(moving === undefined ? {} : { moving }, () => new Promise(() => {}));
    game.gate.enter();
    assert.equal(game.guard.moving, waits, `moving: ${moving}`);
  }
});

/** Überspringt mit dem Ereignis `skip` und zählt, was davon und danach auf dem Bild ankommt */
function skipping(skip: string) {
  const run = Promise.withResolvers<void>(), game = start({}, () => run.promise, (page) => page.addEventListener(skip, () => run.resolve())), got: string[] = [];
  for (const type of ["contextmenu", "keydown"]) game.canvas.addEventListener(type, () => got.push(type));
  game.gate.enter();
  return { ...game, got };
}

test("FA-E-38: nach dem Klick, der zum Überspringen gehört, geht das Menü über die Tastatur wieder", async () => {
  const game = skipping("pointerdown");
  await game.press();
  await later();
  await game.fire("contextmenu", 0);
  assert.deepEqual(game.got, [], "gehört noch zum Druck, etwa die rechte Taste");
  await game.lift();
  await game.fire("contextmenu", 0);
  assert.deepEqual([game.got, game.sent], [["contextmenu"], []]);
});

test("FA-E-38: kommt nach dem Überspringen gar kein Klick, geht das Menü kurz nach dem Loslassen wieder", async () => {
  const game = skipping("pointerdown");
  await game.press();
  await later();
  await game.fire("pointerup");
  await new Promise((r) => setTimeout(r, CLICK_MS + 50));
  await game.fire("contextmenu", 0);
  assert.deepEqual(game.got, ["contextmenu"]);
});

test("FA-E-38: beim Antippen kommt der Klick erst nach dem Loslassen. Endet die Eröffnung dabei, gilt er nicht", async () => {
  const game = skipping("pointerup");
  await game.press();
  await game.fire("pointerup");
  await later();
  assert.deepEqual([game.gate.view.phase, game.host.held], ["gone", false]);
  await game.fire("click");
  assert.deepEqual(game.sent, []);
  await game.click();
  assert.deepEqual(game.sent, ["walkTo"]);
});

test("FA-E-38: die Taste, die die Eröffnung überspringt, öffnet nicht auch noch die Hilfe, die nächste schon", async () => {
  const game = skipping("keydown");
  await game.fire("keydown");
  assert.deepEqual([game.gate.view.phase, game.got], ["gone", []]);
  await later();
  await game.fire("keydown");
  assert.deepEqual(game.got, ["keydown"]);
});
