import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { createRays } from "./rays.ts";

/** Eine Fläche, deren Stift nur zählt, was er tut */
function board(gives = true) {
  const done: string[] = [], pen = new Proxy({}, { get: (_, name) => (...of: unknown[]) => { done.push(String(name)); return of.length > 3 ? { addColorStop() {} } : undefined; }, set: () => true });
  return { done, canvas: { width: 0, height: 0, getContext: () => (gives ? pen : null) } as unknown as HTMLCanvasElement };
}
/** Browser, der die ersten `count` Flächen hergibt */
function browser(t: TestContext, count: number) {
  const warned: string[] = [], made: string[][] = [], before = { document: globalThis.document, Path2D: globalThis.Path2D };
  const next = () => { const b = board(made.length < count); made.push(b.done); return b.canvas; };
  Object.assign(globalThis, { document: { createElement: next }, Path2D: class {} });
  t.after(() => void Object.assign(globalThis, before));
  t.mock.method(console, "warn", (text: string) => void warned.push(text));
  return { next, made, warned };
}
const use = (canvas: HTMLCanvasElement) => { const rays = createRays(canvas); rays.size(1920, 804, 1459); rays.draw({ x: 0.1, power: 1 }); };

test("FA-E-40: menu.no-canvas – ohne Zeichenfläche steht das Menü ohne Lichtbahnen, mit einer einzigen Warnung", (t) => {
  for (const count of [0, 1, 2, 3]) {
    const { next, warned } = browser(t, count);
    assert.doesNotThrow(() => use(next()), `${count} Flächen`);
    assert.equal(warned.length, 1);
    assert.match(warned[0]!, /^menu\.no-canvas: /);
    t.mock.restoreAll();
  }
});

test("FA-E-40: Mit Zeichenfläche entstehen die Lichtbahnen, ohne Licht werden sie gelöscht", (t) => {
  const { next, made, warned } = browser(t, 4), rays = createRays(next());
  rays.size(1920, 804, 1459);
  rays.draw({ x: 0, power: 1 });
  assert.ok(made[0]!.includes("drawImage") && !made[0]!.includes("clearRect"));
  rays.draw({ x: 0, power: 0 });
  assert.deepEqual([made[0]!.at(-1), warned.length], ["clearRect", 0]);
});
