// Splitter der Tusche (FA-E-96): wann sie fallen, wann keine, und dass nie etwas liegen bleibt. Die Netze sind echt, die Grafik fehlt.
import assert from "node:assert/strict";
import { test } from "node:test";
import { BoxGeometry, DepthTexture, Group, Mesh, type InstancedBufferGeometry } from "three/webgpu";
import { texture } from "three/tsl";
import { createSeats } from "../../world/seats.ts";
import { createShading } from "./shading.ts";
import { createRoomShards } from "./shards.ts";

const DARK = { flag: "test.schatten" }, FEAR = { flag: "test.angst" };
function probe({ fear = true, hiddenTwin = false } = {}) {
  const group = new Group(), root = new Group(), box = new Mesh(new BoxGeometry(0.5, 1.7, 0.3)), twin = new Mesh(new BoxGeometry(0.5, 1.7, 0.3)), shade = { crumble: 0, skin: [box, twin] as Mesh[] };
  box.position.y = twin.position.y = 0.85; twin.position.x = hiddenTwin ? 9 : 0; twin.visible = !hiddenTwin; root.position.set(1, 0.2, 0); root.add(box, twin); group.add(root); group.updateMatrixWorld(true);
  // Die Kiste hat keine Knochen, ihre Haltung ist die Ruhelage.
  const seat = createSeats().take("shared", "free"), stage = { active: { id: "eins" }, lights: () => [], prepare: (o: never) => seat.prepare(o), seat: () => seat };
  const made = createRoomShards({ stage, actor: (key: string) => (key === "player" ? { root, shade } : undefined), room: { id: "eins", group, world: { shades: { s: { actor: "player", when: DARK, ...(fear ? { fear: FEAR } : {}) } } } }, shading: createShading(texture(new DepthTexture(4, 4))), amount: 1 } as unknown as Parameters<typeof createRoomShards>[0]);
  const flakes = group.children.find((o) => o.name === "flocken") as Mesh | undefined;
  let time = 5;
  const step = (sec: number, to?: number, calm = false) => { const n = Math.round(sec * 60), from = shade.crumble; for (let i = 1; i <= n; i++) { time += 1 / 60; if (to !== undefined) shade.crumble = from + ((to - from) * i) / n; made!.update(time, calm); } };
  const born = () => (flakes!.visible ? (flakes!.geometry as InstancedBufferGeometry).instanceCount : 0);
  return { made, group, flakes, shade, step, born, places: () => Array.from({ length: born() }, (_, i) => flakes!.geometry.getAttribute("aFrom").getX(i)) };
}
/** Bis dahin ist die Tusche fast weg */
const DONE = 0.99;

test("FA-E-96: Splitter fallen nach und nach, solange die Tusche bricht, höchstens 90. Danach vergehen sie", () => {
  const { step, born, shade } = probe();
  step(0.5); assert.equal(born(), 0);
  step(1.2, 0.5); const half = born(); assert.ok(half > 30 && half < 70, String(half));
  step(1.2, DONE); assert.equal(born(), 90);
  shade.crumble = 0; step(1); assert.equal(born(), 90, "sie fallen zu Ende, auch wenn die Figur schon frei ist");
  step(12); assert.equal(born(), 0);
});

test("FA-E-96: Beim zweiten Mal fallen wieder 90", () => {
  const { step, born, shade } = probe();
  step(0.1); step(2.4, DONE); shade.crumble = 0; step(1); step(1.2, 0.5); assert.ok(born() < 70); step(1.2, DONE); assert.equal(born(), 90);
});

test("FA-E-96: Nach Überspringen, Raumwechsel und bei „Bewegung verringern“ liegt nichts, und bis zum nächsten Mal fällt nichts nach", () => {
  for (const leap of ["skip", "room", "calm"]) {
    const { made, group, step, born, shade } = probe();
    step(0.1); step(1.2, 0.5); assert.ok(born() > 0);
    if (leap === "skip") made!.clear(); else if (leap === "room") { group.visible = false; step(0.1); group.visible = true; } else step(0.1, undefined, true);
    step(0.5, 0.7); assert.equal(born(), 0, leap);
    shade.crumble = 0; step(0.1); step(2.4, DONE); assert.equal(born(), 90, `${leap}, danach`);
  }
});

test("FA-E-96: Nur von Netzen, die zu sehen sind. Ohne `fear` im Raum gibt es keine Flocken", () => {
  const { step, places } = probe({ hiddenTwin: true });
  step(0.1); step(2.4, DONE);
  assert.ok(places().length > 60 && places().every((x) => x < 2));
  const none = probe({ fear: false }); assert.deepEqual([none.made, none.flakes], [undefined, undefined]);
});
