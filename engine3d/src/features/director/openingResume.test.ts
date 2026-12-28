// Eigene Datei: Der echte Titel (`titleGate`) geht je Prozess nur einmal auf.
import assert from "node:assert/strict";
import test from "node:test";
import { Vector3 } from "three";
import { createRuntimeHost } from "../../app/runtimeHost.ts";
import { titleGate } from "../../ui/title/gate.ts";
import type { WorldContext } from "../../world/context.ts";
import { newRuntime } from "../../world/testWorld.ts";
import { createDesk } from "./desk.ts";
import { startOpening } from "./opening.ts";

test("FA-E-57: Mit einem Spielstand entsteht keine Eröffnung, der Titel blendet nur aus und hält solange die Eingaben fest", async (t) => {
  const { window, location, document } = globalThis, home = () => ({ position: new Vector3(), target: new Vector3(), fov: 30, exposure: 1 }), dataset: DOMStringMap = {};
  Object.assign(globalThis, { window: new EventTarget(), location: { search: "" }, document: { documentElement: { dataset } } });
  t.after(() => Object.assign(globalThis, { window, location, document }));
  const host = createRuntimeHost(newRuntime());
  let created = 0;
  const opening = startOpening(() => { created++; return { update() {}, dispose() {} }; }, { host, resumed: true } as WorldContext, createDesk(home), home);
  titleGate.ready();
  assert.deepEqual([created, host.held], [0, false]);
  titleGate.enter();
  assert.deepEqual([titleGate.view.opening, host.held, "hideUi" in dataset, opening.moving], ["clear", true, false, false]);
  await titleGate.entered;
  await new Promise((r) => setTimeout(r, 5));
  assert.deepEqual([titleGate.view.phase, host.held], ["gone", false]);
});
