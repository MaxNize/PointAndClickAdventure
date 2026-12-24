import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { BoxGeometry, Group, Mesh, MeshStandardMaterial } from "three/webgpu";
import { indexNodes, type LoadedAsset } from "./assets.ts";
import { createAssetStore } from "./assetStore.ts";
import { noCanvas } from "./noCanvas.ts";
import { createStage } from "./stage.ts";
import { content, worlds } from "./testWorld.ts";

const BUILT = ["tuer", "tisch", "stuhl"], never = new AbortController().signal;
const fake = (): LoadedAsset => { const root = new Group(); root.add(new Mesh(new BoxGeometry(), new MeshStandardMaterial({ name: "mat:holz-dunkel" }))); return { root, node: indexNodes(root), clips: [] }; };

/** Lager, dessen Ladevorgänge der Test von Hand beendet */
function manual() {
  const open: { url: string; done(a: LoadedAsset): void; fail(e: Error): void }[] = [];
  const store = createAssetStore(BUILT, (url) => new Promise((done, fail) => open.push({ url, done, fail })));
  return { store, open, urls: () => open.map((o) => o.url) };
}

test("FA-E-31: Eine GLB zweier Räume lädt einmal und bleibt, bis der letzte sie hergibt", async () => {
  const { store, open, urls } = manual(), a = store.want("a", ["tuer", "tisch", "fehlt"], never), b = store.want("b", ["tuer", "tuer"], never);
  assert.deepEqual(urls(), ["/tuer.glb", "/tisch.glb"]);
  open.forEach((o) => o.done(fake()));
  const [ofA, ofB] = await Promise.all([a, b]);
  assert.deepEqual([[...ofA.keys()], ofA.get("tuer") === ofB.get("tuer")], [["tuer", "tisch"], true]);
  store.release("a");
  assert.equal(store.count, 1);
  assert.equal((await store.want("a", ["tuer"], never)).get("tuer"), ofB.get("tuer"));
  store.release("a"); store.release("b");
  assert.equal(store.count, 0);
  void store.want("a", ["tuer"], never);
  assert.equal(open.length, 3, "danach lädt sie frisch");
});

test("FA-E-31: Bricht ein Raum ab, lädt weiter, worauf ein anderer wartet", async () => {
  const { store, open, urls } = manual(), leaving = new AbortController();
  const a = store.want("a", ["tuer", "tisch"], leaving.signal), b = store.want("b", ["tuer"], never);
  leaving.abort(new Error("Umweg"));
  await assert.rejects(a, /Umweg/);
  assert.equal(store.count, 1, "nur der Tisch ist weg");
  open.forEach((o) => o.done(fake()));
  assert.ok((await b).has("tuer"));
  // Kommt der Raum gleich wieder, gilt der abgebrochene Ladevorgang nicht mehr als seiner.
  void store.want("a", ["tisch"], never);
  assert.deepEqual(urls(), ["/tuer.glb", "/tisch.glb", "/tisch.glb"]);
  await assert.rejects(store.want("a", ["stuhl"], leaving.signal), /Umweg/);
  assert.equal(open.length, 3, "schon abgebrochen: lädt nichts");
});

test("FA-E-31: Ein Abbruch nimmt nicht weg, was der Raum schon vorher hatte", async () => {
  const { store, open } = manual(), first = store.want("a", ["tuer"], never), more = new AbortController(), second = store.want("a", ["tuer", "tisch"], more.signal);
  open[0]!.done(fake());
  await first;
  more.abort(new Error("Umweg"));
  await assert.rejects(second, /Umweg/);
  assert.equal(store.count, 1);
});

test("FA-E-31: Bricht das Vorladen ab, bleibt die GLB für das Betreten desselben Raums gezählt", async () => {
  const { store, open } = manual(), ahead = new AbortController(), first = store.want("a", ["tuer"], ahead.signal), second = store.want("a", ["tuer"], never);
  ahead.abort(new Error("Umweg"));
  await assert.rejects(first, /Umweg/);
  assert.equal(store.count, 1);
  const next = store.want("b", ["tuer"], never);
  assert.equal(open.length, 1, "der Nachbarraum lädt sie nicht doppelt");
  open[0]!.done(fake());
  assert.equal((await second).get("tuer"), (await next).get("tuer"));
  void store.want("a", ["tuer"], never);
  store.release("a");
  assert.equal(store.count, 1, "der Nachbarraum braucht sie noch");
  store.release("b");
  assert.equal(store.count, 0, "release nimmt alle Aufrufe des Raums zurück");
});

test("FA-E-31: Eine GLB, die nicht lädt, fehlt im Ergebnis, und der nächste Versuch lädt neu", async (t: TestContext) => {
  const seen = t.mock.method(console, "error", () => {}), { store, open } = manual(), first = store.want("a", ["tuer", "tisch"], never);
  open[0]!.fail(new Error("404")); open[1]!.done(fake());
  assert.deepEqual([...(await first).keys()], ["tisch"]);
  assert.match(String(seen.mock.calls[0]!.arguments[0]), /asset\.load-failed: tuer\.glb/);
  const again = store.want("a", ["tuer"], never);
  open[2]!.done(fake());
  assert.ok((await again).has("tuer"));
});

test("FA-E-31: Eine Tür steht auch im zweiten Raum wie frisch geladen, wenn der erste schon wieder ging", async (t) => {
  noCanvas(t); t.mock.method(console, "error", () => {});
  const [ROOM, NEXT, OTHER] = ["werkstatt", "foyer", "galerie"], door = Object.values(worlds.get(ROOM)!.doors).find((d) => worlds.get(NEXT)!.assets.some((a) => a.id === d.asset))!.asset;
  const store = createAssetStore([door], async () => fake()), assets = await store.want(ROOM, [door], never), mesh = () => assets.get(door)!.root.children[0] as Mesh, before = mesh().material;
  const stage = createStage({ scene: new Group() as never, content, worlds, assets, rooms: [OTHER, ROOM], onHit() {} });
  await store.want(NEXT, [door], never);
  stage.show([]); stage.setActive(OTHER);
  stage.remove(ROOM); store.release(ROOM);
  const later = await store.want(NEXT, [door], never);
  // Nur Ja oder Nein vergleichen: Sonst druckt Node bei Rot eine Minute lang den ganzen Raum aus.
  assert.ok(mesh().material === before, "das Geladene trägt noch seinen Platzhalter");
  assert.ok(!stage.room(OTHER).asset(door));
  const standing = stage.add(NEXT, later).asset(door)!;
  assert.ok(standing.root !== later.get(door)!.root && (standing.root.children[0] as Mesh).material !== before);
});
