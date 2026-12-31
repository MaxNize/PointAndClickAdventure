// Aufwärmen der Räume ohne Browser: Reihenfolge, Vorrang, und dass eine Portion nichts verstellt.
import assert from "node:assert/strict";
import test from "node:test";
import { setFlagsFromString } from "node:v8";
import { runInNewContext } from "node:vm";
import { BoxGeometry, Group, InstancedBufferGeometry, Layers, Mesh, MeshBasicNodeMaterial, PointLight, Scene, type Object3D } from "three/webgpu";
import type { Stage } from "./stage.ts";
import { alone, createWarmup, only } from "./warmup.ts";
import { warmAll } from "./testWarmup.ts";

const CAMERA = new Layers();
function setup(rooms: Record<string, number>) {
  const scene = new Scene(), lamp = new PointLight(), figure = new Mesh(new BoxGeometry(), new MeshBasicNodeMaterial()), guest = new Mesh(figure.geometry, figure.material);
  figure.name = "figur";
  guest.name = "gast";
  guest.visible = false;
  scene.add(lamp, figure, guest);
  const groups = Object.entries(rooms).map(([id, n]) => {
    const group = new Group(), hidden = new Group();
    group.visible = id === "a"; // der Startraum ist schon zu sehen
    hidden.visible = false;
    group.add(hidden);
    for (let i = 0; i < n; i++) { const m = new Mesh(figure.geometry, figure.material); m.name = `${id}-${i}`; (i % 2 ? hidden : group).add(m); }
    scene.add(group);
    return [id, { id, group }] as const;
  });
  const all = new Map(groups), stage = { scene, rooms: all, room: (id: string) => all.get(id)! } as unknown as Stage;
  /** Was three jetzt zeichnen würde */
  const seen = () => { const out: string[] = []; scene.traverseVisible((o) => { if ((o as Mesh).isMesh && o.layers.test(CAMERA)) out.push(o.name); }); return out; };
  const state = () => { const out: unknown[] = []; scene.traverse((o: Object3D) => out.push(o.visible, o.frustumCulled, o.layers.mask)); return out; };
  return { scene, stage, lamp, seen, state };
}

test("FA-E-31: Eine Portion zeigt nur ihre Meshes, auch ausgeblendete, lässt die Lampen in Ruhe und stellt alles wieder her", () => {
  const { scene, stage, lamp, seen, state } = setup({ a: 4, b: 2 }), before = state();
  const part = stage.room("a").group.getObjectByName("a-1") as Mesh;
  only(scene, [part], () => { assert.deepEqual(seen(), ["a-1"]); assert.equal(part.frustumCulled, false); assert.ok(lamp.visible && lamp.layers.test(CAMERA)); });
  assert.deepEqual(state(), before);
  assert.throws(() => only(scene, [part], () => { throw new Error("Grafik weg"); }), /Grafik weg/);
  assert.deepEqual(state(), before);
});

test("FA-E-31: Übersetzt wird je Aufruf genau ein Netz, die übrige Szene bleibt unberührt, und ihre Matrizen rechnet ein Raum nur einmal", async (t) => {
  const { scene, stage, state } = setup({ a: 3, b: 5 }), before = state(), calls: string[] = [];
  const names: string[] = [], masks = () => { const out: [string, number][] = []; scene.traverse((o) => { out.push([o.name, o.layers.mask]); }); return out; }, untouched = masks();
  const warmup = await createWarmup({
    stage, first: "a", draw() {}, reveal: () => Promise.resolve(),
    compile: (mesh) => { if (mesh) { names.push(mesh.name); assert.deepEqual(masks(), untouched); assert.ok(mesh.visible && !mesh.frustumCulled && mesh.parent!.visible && stage.room("b").group.visible); } return Promise.resolve(); },
  });
  t.mock.method(scene, "updateMatrixWorld", () => { calls.push("Matrizen"); });
  await warmup.heat("b", () => Promise.resolve());
  assert.deepEqual([names.sort(), calls], [["b-0", "b-1", "b-2", "b-3", "b-4"], ["Matrizen"]]);
  assert.deepEqual(state(), before);
});

test("FA-E-31: Ein ausgeblendetes, abgeschnittenes Netz geht ohne alles darunter an three, danach ist alles wie vorher, auch nach einem Fehler", () => {
  const { stage, seen, state } = setup({ a: 4, b: 1 }), mesh = stage.room("a").group.getObjectByName("a-1") as Mesh, between = new Group(), deep = new Mesh(mesh.geometry, mesh.material), child = new Mesh(mesh.geometry, mesh.material);
  between.add(deep); mesh.add(child, between);
  mesh.visible = false;
  child.layers.set(3);
  const own = child.layers, before = state(), others = seen();
  const look = () => { assert.deepEqual([child.layers.mask, deep.layers.mask, mesh.visible, mesh.frustumCulled], [0, 0, true, false]); assert.ok(others.every((name) => seen().includes(name))); };
  alone(mesh, look);
  assert.deepEqual(state(), before);
  assert.ok(child.layers === own);
  assert.throws(() => alone(mesh, () => { look(); throw new Error("Grafik weg"); }), /Grafik weg/);
  assert.deepEqual(state(), before);
});

test("FA-E-31: Der Startraum ist als Erster bereit, ein gewünschter Raum überholt die anderen, jedes Mesh kommt genau einmal dran", async () => {
  const { stage, seen, state } = setup({ a: 3, b: 6, c: 4, d: 2 }), before = state(), compiled: string[] = [], drawn: string[] = [], shown: string[] = [];
  let open = false;
  const turns: (() => void)[] = [];
  const warmup = await warmAll({
    stage, order: ["a", "b", "c", "d"], portion: 2,
    compile: (mesh) => { compiled.push(...(mesh ? [mesh.name] : seen())); return Promise.resolve(); }, draw: () => { drawn.push(...seen()); },
    turn: () => (open ? Promise.resolve() : new Promise((go) => turns.push(go))), reveal: (room) => { shown.push(room); return Promise.resolve(); },
  });
  assert.deepEqual(["a", "b", "c", "d"].map(warmup.ready), [true, false, false, false]);
  assert.deepEqual([...compiled].sort(), ["a-0", "a-1", "a-2", "figur", "gast"], "der Startraum samt Figuren");
  void warmup.want("d");
  open = true;
  for (const go of turns) go();
  await warmup.done;
  assert.deepEqual(shown, ["d", "b", "c"]);
  assert.equal(new Set(compiled).size, compiled.length);
  assert.equal(compiled.length, 17);
  // Was im Startraum ausgeblendet ist, zeichnet das erste Bild nicht. Ohne Aufwärmen stockte es beim ersten Auftritt.
  // `a-0` ist dabei, weil nur ein beleuchtetes Stück des Raums die Schatten seiner Lampen anfordert.
  assert.deepEqual([...drawn].sort(), ["a-0", "a-1", "gast", ...compiled.slice(5)].sort());
  assert.deepEqual(state(), before);
});

test("FA-E-31: Beginnt mitten in einer Portion eine Fahrt, übersetzt nichts mehr, bis sie vorbei ist", async () => {
  const { stage } = setup({ a: 1, b: 4 }), turns: (() => void)[] = [];
  let built = 0;
  const warmup = await warmAll({
    stage, order: ["a", "b"], compile: () => { built++; return Promise.resolve(); }, draw() {}, slice: () => 0,
    turn: () => new Promise((go) => turns.push(go)), reveal: () => Promise.resolve(),
  });
  const frame = async () => { for (const go of turns.splice(0)) go(); await new Promise((go) => setTimeout(go, 2)); }, before = built;
  for (let i = 0; i < 20 && built === before; i++) await frame();
  assert.equal(built, before + 1);
  await new Promise((go) => setTimeout(go, 20)); // die Fahrt: keine Gelegenheit
  assert.equal(built, before + 1, "die Portion geht erst danach weiter");
  for (let i = 0; i < 20 && !warmup.ready("b"); i++) await frame();
  assert.equal(built, before + 4);
});

test("FA-E-31: Wird der Raum mitten im Übersetzen aufgegeben, endet das Aufwärmen erst, wenn three fertig ist", async () => {
  const { stage } = setup({ a: 1, b: 3 }), slow = Promise.withResolvers<void>();
  let first = true, turns = 0, over = false;
  const { heat } = await createWarmup({ stage, first: "a", compile: () => (first ? ((first = false), Promise.resolve()) : slow.promise), draw() {}, slice: () => 0, reveal: () => Promise.resolve() });
  const ended = heat("b", () => (++turns > 2 ? Promise.reject(new Error("aufgegeben")) : Promise.resolve())).catch((e: unknown) => { over = true; return String(e); });
  await new Promise((go) => setTimeout(go, 5));
  assert.equal(over, false);
  slow.resolve();
  assert.equal(await ended, "Error: aufgegeben");
});

/** Startraum und `b` mit `n` Meshes. Was übersetzt, bleibt offen, bis der Test es beendet. */
async function slowRoom(n: number, slice: () => number) {
  const { stage } = setup({ a: 1, b: n }), open: PromiseWithResolvers<void>[] = [], log: string[] = [];
  const compile = (mesh?: Mesh) => { if (!mesh) return Promise.resolve(); log.push("übersetzt"); const one = Promise.withResolvers<void>(); open.push(one); return one.promise; };
  return { open, log, idle: () => new Promise((go) => setTimeout(go, 3)), ...(await createWarmup({ stage, first: "a", compile, draw() { log.push("gezeichnet"); }, slice, reveal: () => Promise.resolve() })) };
}

test("FA-E-31: Höchstens zwölf Netze übersetzen zugleich, gezeichnet wird erst, wenn alle fertig sind", async () => {
  const { open, log, idle, heat } = await slowRoom(30, () => 1000), over = heat("b", () => Promise.resolve());
  await idle();
  assert.equal(open.length, 12);
  for (let done = 0; done < 30; done++) { assert.ok(open.length - done <= 12, `${open.length - done} offen`); assert.ok(!log.includes("gezeichnet")); open[done]!.resolve(); await idle(); }
  await over;
  assert.deepEqual(log, [...Array<string>(30).fill("übersetzt"), ...Array<string>(3).fill("gezeichnet")]);
});

test("FA-E-31: Beginnt eine Fahrt, während zwölf Netze offen sind, kommt keines dazu, bis sie vorbei ist, und ein Abbruch wird bemerkt", async () => {
  const { open, idle, heat } = await slowRoom(15, () => 1000), ride = Promise.withResolvers<void>();
  let riding = false;
  const over = heat("b", () => (riding ? ride.promise : Promise.resolve())).catch(String);
  await idle();
  riding = true;
  open[0]!.resolve();
  await idle();
  assert.equal(open.length, 12, "die alte Scheibe läuft weiter");
  ride.reject(new Error("aufgegeben"));
  for (const one of open) one.resolve();
  assert.deepEqual([await over, open.length], ["Error: aufgegeben", 12]);
});

test("FA-E-31: Scheitert eines von vier Netzen, wirft das Aufwärmen den ersten Fehler, auch wenn es längst beim nächsten ist", async () => {
  for (const at of [0, 3]) {
    const { open, log, idle, heat } = await slowRoom(4, () => 0), over = heat("b", idle as () => Promise<void>).catch(String);
    while (open.length <= at) await idle();
    open[at]!.reject(new Error("Programm kaputt"));
    await idle(); await idle();
    for (const one of open) one.resolve();
    assert.equal(await over, "Error: Programm kaputt");
    assert.ok(open.length <= at + 2 && !log.includes("gezeichnet"));
  }
});

test("FA-E-31: Instanzen, die ihr Raum noch nie gezählt hat, zeichnet das Aufwärmen als eine statt als unendlich viele", async () => {
  const { stage } = setup({ a: 1, b: 1 }), grass = [Infinity, 40, 0].map((n) => Object.assign(new InstancedBufferGeometry(), { instanceCount: n })), drawn: number[][] = [];
  for (const g of grass) stage.room("b").group.add(new Mesh(g, new MeshBasicNodeMaterial()));
  const note = () => { drawn.push(grass.map((g) => g.instanceCount)); };
  const warmup = await warmAll({ stage, order: ["a", "b"], compile: () => Promise.resolve(), draw: note, turn: () => Promise.resolve(), reveal: () => { note(); return Promise.resolve(); } });
  await warmup.done;
  assert.ok(drawn.length >= 2);
  // Auch `reveal` zeichnet den Raum, ohne dass er aktiv ist. Wer schon gezählt hat, behält seine Zahl.
  for (const counts of drawn.slice(-2)) assert.deepEqual(counts, [1, 40, 0]);
});

test("FA-E-31: Andere Arbeit geht vor: Die übrigen Räume warten darauf, nur der gewünschte nicht, auch wenn sie scheitert", async () => {
  const { stage } = setup({ a: 1, b: 2, c: 2, d: 2 }), shown: string[] = [], calls: string[] = [];
  const warmup = await warmAll({
    stage, order: ["a", "b", "c", "d"], compile: () => { calls.push("compile"); return Promise.resolve(); }, draw() {},
    turn: () => Promise.resolve(), reveal: (room) => { shown.push(room); return Promise.resolve(); },
  });
  const other = Promise.withResolvers<void>(), idle = () => new Promise((go) => setTimeout(go, 5));
  warmup.after(other.promise);
  await idle();
  assert.deepEqual([calls.length, shown], [1, []], "nur der Startraum");
  void warmup.want("c");
  await idle();
  assert.deepEqual(shown, ["c"]);
  other.reject(new Error("Gegenstände fehlen"));
  await warmup.done;
  assert.deepEqual(shown, ["c", "b", "d"]);
});

test("FA-E-31: Arbeit der Pakete am fertigen Raum: vor dem Titel am Stück, danach eine Portion je Bild, erst dann ist er bereit", async () => {
  const { stage } = setup({ a: 1, b: 1 }), log: string[] = [];
  let ready = () => false, turns: (() => void)[] = [];
  const warmup = await warmAll({
    stage, order: ["a", "b"], compile: () => { log.push("übersetzt"); return Promise.resolve(); }, draw() {},
    turn: () => new Promise((go) => turns.push(go)), reveal: (room) => { log.push(`gezeigt ${room}`); return Promise.resolve(); },
    warmed: (room) => { let n = 0; return [{ next() { log.push(`${room}${++n}`); assert.equal(ready(), false, "noch nicht bereit"); return n < 3; } }]; },
  });
  assert.deepEqual(log, ["übersetzt", "a1", "a2", "a3"]);
  ready = () => warmup.ready("b");
  log.length = 0;
  /** So viel geschieht in einem Bild */
  const frame = async () => { const from = log.length; for (const go of turns.splice(0)) go(); await new Promise((go) => setTimeout(go, 2)); return log.slice(from); };
  const frames: string[][] = [];
  for (let i = 0; i < 20 && !warmup.ready("b"); i++) frames.push(await frame());
  turns = [];
  assert.deepEqual(frames.filter((f) => f.length), [["übersetzt"], ["b1"], ["b2"], ["b3", "gezeigt b"]]);
  await warmup.done;
});

test("FA-E-31: Übersetzt die Grafik erst beim Zeichnen (WebGL2), ist der Startraum vor dem Titelbild ganz gezeichnet, danach kommt je Bild höchstens ein neues Material", async () => {
  const { stage, seen } = setup({ a: 4, b: 4 }), drawn: string[][] = [], shares: number[] = [];
  let settled = 0;
  for (const id of ["a", "b"]) (stage.room(id).group.getObjectByName(`${id}-2`) as Mesh).material = new MeshBasicNodeMaterial();
  const deps = { stage, first: "a", compile: () => Promise.resolve(), draw: () => { drawn.push(seen()); }, reveal: () => Promise.resolve(), turn: () => Promise.resolve() };
  const warmup = await createWarmup({ ...deps, settle: () => { settled++; return Promise.resolve(); } }, (share) => shares.push(share));
  assert.deepEqual([...new Set(drawn.flat())].sort(), ["a-0", "a-1", "a-2", "a-3", "figur", "gast"], "auch Ausgeblendetes, vor dem Titelbild");
  assert.equal(settled, drawn.length, "nach jeder Portion wartet das Ladebild auf die Grafik");
  assert.ok(shares.length > 2 && shares.at(-1) === 1 && shares.every((s, i) => !i || s >= shares[i - 1]!), "der Balken rückt mit");
  drawn.length = 0;
  await warmup.finish(deps.turn);
  assert.equal(drawn.length, 0, "nach der Freigabe kommt im Startraum nichts nach");
  const [other, late] = ["b-0", "b-3"].map((name) => stage.room("b").group.getObjectByName(name) as Mesh) as [Mesh, Mesh];
  late.material = other.material = new MeshBasicNodeMaterial();
  await warmup.heat("b", deps.turn);
  const known = new Set(["a-0", "a-2"].map((name) => (stage.room("a").group.getObjectByName(name) as Mesh).material));
  for (const part of drawn) {
    const fresh = new Set(part.map((name) => (stage.room("b").group.getObjectByName(name) as Mesh).material).filter((m) => !known.has(m)));
    assert.ok(fresh.size <= 1, `${part.join(", ")}: ${fresh.size} neue Materialien in einem Bild`);
    for (const m of fresh) known.add(m);
  }
  assert.deepEqual([drawn.flat().sort(), known.size], [["b-0", "b-1", "b-2", "b-3"], 4]);
});

test("FA-E-31: Scheitert das Aufwärmen, meldet es sich, und der Raum ist trotzdem frei", async (t) => {
  const { stage } = setup({ a: 1, b: 2, c: 2 }), said = t.mock.method(console, "error", () => {});
  let calls = 0;
  const warmup = await warmAll({
    stage, order: ["a", "b", "c"], compile: () => (++calls === 2 ? Promise.reject(new Error("Programm kaputt")) : Promise.resolve()), draw() {},
    turn: () => Promise.resolve(), reveal: (room) => (room === "c" ? Promise.reject(new Error("Bild kaputt")) : Promise.resolve()),
  });
  await warmup.done;
  assert.deepEqual(["b", "c"].map(warmup.ready), [true, true]);
  assert.deepEqual(said.mock.calls.map((c) => String(c.arguments[0])), ["b", "c"].map((r) => `warmup.failed: „${r}“ kann beim ersten Betreten stocken: Error: ${r === "b" ? "Programm" : "Bild"} kaputt`));
});

test("FA-E-31: Das Aufwärmen hält keinen Raum fest: Geht einer, verschwindet er aus dem Speicher, auch der Startraum", async () => {
  setFlagsFromString("--expose-gc");
  const collect = runInNewContext("gc") as () => void, { stage, scene } = setup({ a: 3, b: 2 });
  const warmup = await warmAll({ stage, order: ["a", "b"], compile: () => Promise.resolve(), draw() {}, turn: () => Promise.resolve(), reveal: () => Promise.resolve() });
  await warmup.done;
  const seen = ["a", "b"].map((id) => new WeakRef<Object3D>(stage.room(id).group));
  (stage.rooms as Map<string, unknown>).clear();
  scene.clear();
  for (let i = 0; i < 10 && seen.some((r) => r.deref()); i++) { await new Promise((next) => setTimeout(next, 10)); collect(); }
  assert.deepEqual(seen.map((r) => r.deref() === undefined), [true, true]);
  assert.ok(warmup.ready("a"), "das Aufwärmen selbst gibt es noch");
});
