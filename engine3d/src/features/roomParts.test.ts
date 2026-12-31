// Je Paket: Raum kommt, geht, kommt wieder. Danach gibt es so viele Lampen, Zuhörer, Stimmen und Rechenfäden wie davor.
import assert from "node:assert/strict";
import { test } from "node:test";
import { setFlagsFromString } from "node:v8";
import { runInNewContext } from "node:vm";
import { BoxGeometry, Group, InstancedMesh, MeshBasicMaterial, type Object3D } from "three/webgpu";
import { deviceLoss } from "../render/deviceLoss.ts";
import { assetsOf } from "../world/testAssets.ts";
import effects from "./effects/index.ts";
import { EFFECTS } from "./effects/registry.ts";
import physics from "./physics/index.ts";
import sound from "./sound/index.ts";
import { FIRST, settle, setup } from "./testFeatures.ts";

const ROOM = "werkstatt";

/** Werkstatt mit einer Kette, an der die Physik etwas zu tun hat */
function workshop() {
  const all = assetsOf(ROOM), chain = all.get("kette")!, links = Object.assign(new Group(), { name: "part:kette-glieder" }), hook = new Group();
  links.add(new InstancedMesh(new BoxGeometry(), new MeshBasicMaterial(), 2));
  chain.root.add(links, hook);
  return all.set("kette", { ...chain, node: (name) => ({ "part:kette-glieder": links, "pivot:haken": hook })[name] ?? chain.node(name) });
}

test("FA-E-36: Effekte je Raum: Kommt der Raum wieder, sind sie da, geht er, zeichnet und leuchtet keiner mehr", async (t) => {
  const { stage, come, go, problems, forget, graphics, tick } = await setup(t, { effects });
  const flash = () => stage.seat(ROOM).lights.find((l) => l.name === "blitz");
  come(ROOM);
  const seen = new WeakRef<Object3D>(stage.room(ROOM).group), lamp = flash();
  assert.ok(lamp, "Die Werkstatt hat Funken, also eine Lampe für den Blitz");
  graphics.values.base = "niedrig";
  for (const f of graphics.listeners) f();
  tick();
  assert.equal(flash(), lamp, "Eine andere Stufe baut die Effekte neu, die Lampe bleibt");
  go(ROOM);
  assert.deepEqual(problems(), []);
  forget();
  setFlagsFromString("--expose-gc");
  const collect = runInNewContext("gc") as () => void;
  for (let i = 0; i < 8 && seen.deref(); i++) { await settle(); collect(); }
  assert.ok(!seen.deref(), "Die Effekte halten den Raum fest");
  come(ROOM);
  assert.ok(flash());
  go(ROOM);
  assert.deepEqual(problems(), []);
});

test("FA-E-33: Effekte entstehen nur neu, wenn sich der Anteil der Teilchen ändert, auch wenn die Stufe mitten im Aufbau wechselt", async (t) => {
  const { come, go, graphics, problems } = await setup(t, { effects }), known = EFFECTS as Required<typeof EFFECTS>, make = known.squeak;
  let during = () => {};
  const built = t.mock.method(known, "squeak", (...args: Parameters<typeof make>) => { const now = during; during = () => {}; now(); return make(...args); }).mock;
  const turn = (base: string) => { graphics.values.base = base; for (const f of graphics.listeners) f(); };
  /** Wie oft der Effekt dabei entsteht */
  const count = (work: () => void) => { const before = built.callCount(); work(); return built.callCount() - before; };
  const once = count(() => come(ROOM));
  assert.ok(once > 0, "In der Werkstatt quietscht etwas");
  assert.deepEqual(["mittel", "hoch", "ultra", "niedrig", "hoch"].map((base) => count(() => turn(base))), [0, 0, once, once, once], "Mittel und Hoch haben gleich viele Teilchen");
  for (const [base, times] of [["mittel", 1], ["ultra", 2]] as const) {
    go(ROOM);
    during = () => turn(base);
    assert.equal(count(() => come(ROOM)), times * once, `beim Aufbau auf ${base}`);
  }
  assert.deepEqual(problems(), []);
});

test("FA-E-36: Scheitern die Effekte nach dem Blitz, läuft das Spiel weiter, auch wenn der Raum danach geht", async (t) => {
  const { stage, come, go, problems, tick } = await setup(t, { effects });
  // Die Funken haben ihren Blitz schon angemeldet, dann wirft der nächste Effekt.
  t.mock.method(EFFECTS as Required<typeof EFFECTS>, "squeak", () => { throw new Error("kaputt"); });
  come(ROOM);
  assert.match(problems().join(), /^feature\.room-failed.*kaputt/);
  const { lights } = stage.seat(ROOM);
  assert.ok(lights.every((l) => l.name !== "blitz" || l.intensity === 0));
  assert.doesNotThrow(() => { go(ROOM); tick(); });
});

test("FA-E-40: Hinter einem stehenden Titel bleibt der Raum still", async (t) => {
  const { counts, click, tick } = await setup(t, { sound }, FIRST, "");
  await settle(); click(); tick(); await settle(); tick();
  assert.equal(counts.playing, 0);
});

test("FA-E-36: Klang je Raum: Stimmen und Knoten des Raums gehen mit ihm, die der anderen bleiben", async (t) => {
  const { counts, click, stage, come, go, problems, tick } = await setup(t, { sound });
  await settle(); click(); tick(); await settle(); tick();
  const before = { ...counts };
  assert.ok(before.playing > 0, "In der Rotunde klingt etwas");
  for (let i = 0; i < 2; i++) {
    come(ROOM);
    stage.setActive(ROOM);
    await settle(); tick(); tick();
    assert.ok(counts.playing > 0 && counts.wired > before.wired, "Jetzt klingt die Werkstatt");
    // Ihre Stimmen laufen noch, wenn sie geht.
    stage.setActive(FIRST);
    go(ROOM);
    assert.deepEqual(counts, before, `Besuch ${i + 1}`);
  }
  assert.deepEqual(problems(), []);
});

test("FA-E-41: Nach dem Überspringen endet das Geräusch der Sequenz, und was am Ziel steht, schaltet nicht mehr hörbar", async (t) => {
  const { counts, click, stage, runtime, events, tick } = await setup(t, { sound }), { state } = runtime;
  await settle(); click();
  for (let i = 0; i < 4; i++) { tick(); await settle(); }
  const turn = (flag: string) => { state.flags.add(flag); stage.sync(state); tick(); return counts.playing; }, rest = counts.playing;
  state.cutscenes.push("probe"); runtime.events.emit("cutsceneStarted", { cutscene: "probe" });
  const open = turn("foyer.tor-offen");
  assert.ok(open > rest, "Das Tor schwingt auf");
  state.cutscenes.pop(); runtime.events.emit("cutsceneEnded", { cutscene: "probe", skipped: true });
  assert.equal(turn("ohne-schnitt"), open, "Ohne Schnitt klingt es weiter");
  events.emit("caughtUp", {});
  assert.equal(turn("foyer.feuerwerk-gross"), open - 1, "Es verstummt, und das Feuerwerk beginnt nicht nach");
  tick();
  assert.equal(counts.playing, open - 1);
});

test("FA-E-36: Scheitert die Physik nach dem Start des Rechenfadens, endet er", async (t) => {
  const { counts, heard, come, problems } = await setup(t, { physics }), before = { ...counts, ...heard }, all = workshop();
  t.mock.method(Worker.prototype, "postMessage", () => { throw new Error("kaputt"); });
  come(ROOM, all);
  assert.match(problems().join(), /^feature\.room-failed.*kaputt/);
  assert.deepEqual({ ...counts, ...heard }, before);
});

test("FA-E-36: Physik je Raum: Der Rechenfaden läuft nur, solange die Werkstatt steht", async (t) => {
  const { counts, heard, come, go, problems } = await setup(t, { physics }), before = { ...counts, ...heard };
  for (let i = 0; i < 2; i++) {
    come(ROOM, workshop());
    assert.deepEqual([counts.workers, heard.on], [before.workers + 1, before.on + 3]);
    go(ROOM);
    assert.deepEqual({ ...counts, ...heard }, before);
  }
  assert.deepEqual(problems(), []);
});

// Steht zuletzt: Der Verlust gilt für die ganze Datei und geht nicht zurück.
test("FA-E-33: Ist die Grafikkarte weg, verstummt der Ton und kommt weder mit einem Klick noch mit dem Tab zurück", async (t) => {
  const { audio, click, show } = await setup(t, { sound });
  await settle(); click();
  assert.equal(audio.state, "running");
  deviceLoss.report();
  assert.equal(audio.state, "suspended");
  click(); show();
  assert.equal(audio.state, "suspended");
});
