import assert from "node:assert/strict";
import test from "node:test";
import type { WebGPURenderer } from "three/webgpu";
import { createDeviceLoss } from "./deviceLoss.ts";
import { reportDeviceLoss } from "./renderer.ts";

/** Renderer, an dem nur der Weg der Meldung hängt */
function setup() {
  const seen: unknown[] = [], loss = createDeviceLoss();
  const renderer = { onDeviceLost: (info: unknown) => void seen.push(info) } as unknown as Pick<WebGPURenderer, "onDeviceLost">;
  reportDeviceLoss(renderer, loss);
  return { seen, loss, lose: (reason: string | null) => (renderer.onDeviceLost as (info: object) => void)({ reason, message: "Treiber neu gestartet" }) };
}

test("FA-E-33: Reißt die Grafikkarte ab, steht der Fehlercode in der Konsole und die Meldung ist fällig", (t) => {
  const errors = t.mock.method(console, "error", () => {}).mock;
  // WebGPU nennt `unknown`, WebGL2 keinen Grund.
  for (const reason of ["unknown", null]) {
    errors.resetCalls();
    const { seen, loss, lose } = setup();
    lose(reason);
    assert.equal(seen.length, 1, "three erfährt es weiter");
    assert.ok(loss.lost && loss.shown);
    assert.equal(errors.callCount(), 1);
    assert.match(String(errors.calls[0]!.arguments[0]), /^render\.device-lost: .*Treiber neu gestartet$/);
  }
});

test("FA-E-33: Gibt das Spiel die Grafikkarte selbst her, meldet sich nichts", (t) => {
  const errors = t.mock.method(console, "error", () => {}).mock, { loss, lose } = setup();
  lose("destroyed");
  assert.ok(!loss.lost && !loss.shown);
  assert.equal(errors.callCount(), 0);
});

test("FA-E-33: Beim Verlassen der Seite blitzt die Meldung nicht auf, nach „Zurück“ ist sie da", () => {
  const page = new EventTarget(), loss = createDeviceLoss(page), shown: boolean[] = [];
  loss.subscribe(() => shown.push(loss.shown));
  page.dispatchEvent(new Event("pagehide"));
  loss.report();
  assert.ok(loss.lost, "Bildschleife und Klang halten trotzdem an");
  assert.deepEqual(shown, [false, false]);
  page.dispatchEvent(new Event("pageshow"));
  assert.equal(loss.shown, true);
});
