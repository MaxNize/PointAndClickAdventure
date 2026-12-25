// Tests des Figurenraums ohne Browser: Adresse, Zeit, Auswahl, Kamera, Laufen (FA-DEV-27).
import assert from "node:assert/strict";
import { test } from "node:test";
import { Object3D, Vector3 } from "three";
import type { FigureSpec } from "../world/characterRig.ts";
import { readAddress, START, writeAddress, type View } from "./address.ts";
import type { Body } from "./body.ts";
import { cameraStand, FOV } from "./camera.ts";
import { createClock, FRAME } from "./clock.ts";
import { createHero } from "./hero.ts";
import type { Delivery } from "./lieferung.ts";
import { bodyFor, chooseClip, chooseFigure, chooseOther, clipName, stockEntries, versionsOf, wasDelivered, withDeliveries } from "./roster.ts";
import { createSharpness } from "./sharpness.ts";
import { createWalker } from "./walker.ts";

const near = (a: number, b: number, off = 1e-6) => assert.ok(Math.abs(a - b) <= off, `${a} statt ${b}`);
const spec = (id: string) => ({ id, height: 1.6 }) as unknown as FigureSpec;
const entries = stockEntries(new Map(["vita", "lio", "kolben", "ohne-glb"].map((id) => [id, spec(id)])), new Map([["kolben", { name: "Kassandra Kolben", speed: 360 }]]), ["vita", "lio", "kolben"]);
const delivery = (id: string, figure = true): Delivery => ({ id, name: "Neu", verdict: "gruen", messages: [], hints: [], ...(figure ? { figure: { glb: `/x/${id}.glb`, spec: spec(id) } } : {}) });

test("FA-DEV-27: Die Adresse hält die ganze Ansicht, Vorgaben stehen nicht darin", () => {
  assert.equal(writeAddress(START), "");
  const view: View = { figure: "kolben", file: "/__figurenraum/glb/a1/kolben.glb", detail: "fein", room: "galerie", clip: "ohren-zu", hold: 1.234, tempo: 0.3, loop: false, turn: -135.5, pitch: 20, circle: 40, zoom: 0.5, orbit: true, spin: true, look: "fremd", other: "", ruler: true, walk: true, at: [280, 640] };
  assert.deepEqual(readAddress(writeAddress(view)), view);
});

test("FA-DEV-27: Unbekannte und unmögliche Werte der Adresse fallen auf die Vorgabe oder die Grenze", () => {
  const view = readAddress("?raum=mond&tempo=99&drehung=370&platz=a,b&aussehen=&schleife=ja&naehe=&datei=//boese.example/x.glb");
  assert.deepEqual(view, { ...START, tempo: 2, turn: 10 });
});

test("FA-DEV-27: Vergangene Zeit ist Tempo mal echte Zeit, in der Pause 0", () => {
  const clock = createClock();
  clock.start(100);
  for (const tempo of [0.1, 0.7, 2]) { const from = clock.time; for (let i = 0; i < 60; i++) clock.advance(1 / 60, tempo); near(clock.time - from, tempo); }
  clock.setPaused(true);
  const still = clock.time;
  assert.equal(clock.advance(1, 1), 0);
  assert.equal(clock.time, still);
});

test("FA-DEV-27: Ein Einzelschritt ist genau ein Bild und hält an, auch über den Anfang der Schleife zurück", () => {
  const clock = createClock();
  clock.start(1, 0.5);
  clock.step(1);
  near(clock.time, 0.5 + FRAME);
  assert.ok(clock.paused);
  clock.seek(0); clock.step(-1);
  near(clock.time, 1 - FRAME);
});

test("FA-DEV-27: Die Schleife läuft um, einmal bleibt am Ende stehen und beginnt danach von vorn", () => {
  const clock = createClock();
  clock.start(2); clock.advance(2.5, 1);
  near(clock.time, 0.5);
  clock.setLoop(false); clock.start(2);
  near(clock.advance(2.5, 1), 2);
  assert.deepEqual([clock.time, clock.paused], [2, true]);
  clock.setPaused(false);
  assert.equal(clock.time, 0);
});

test("FA-DEV-27: Zur Auswahl stehen gebaute Figuren mit Anzeigename, nach Namen sortiert", () => {
  assert.deepEqual(entries.map((e) => e.name), ["Kassandra Kolben", "Lio", "Vita"]);
  near(entries[0]!.speed, 1.8);
  assert.equal(chooseFigure(entries, "gibt-es-nicht").key, "vita");
  assert.throws(() => chooseFigure([], "vita"), /figurenraum\.no-figures/);
});

test("FA-DEV-27: Daneben steht Vita, vor Vita selbst eine andere, auf Wunsch niemand", () => {
  assert.equal(chooseOther(entries, "vita", "kolben")?.key, "vita");
  assert.equal(chooseOther(entries, "vita", "vita")?.key, "lio");
  assert.equal(chooseOther(entries, "", "vita"), undefined);
});

test("FA-DEV-27: Eine Lieferung steht neben der vorhandenen Figur, ohne Figur nicht zur Auswahl", () => {
  const all = withDeliveries(entries, [delivery("kolben"), delivery("kaputt", false)]);
  assert.deepEqual(all.map((e) => e.key), ["neu-kolben", "kolben", "lio", "vita"]);
  near(all[0]!.speed, 1.8);
  assert.ok(wasDelivered("neu-kolben") && !wasDelivered("kolben"));
  assert.equal(chooseFigure(entries, "neu-kolben").key, "kolben");
});

test("FA-DEV-29: Jede Figur bringt ihre feine Fassung mit, wenn es sie gibt, im Bestand wie in der Lieferung", () => {
  const specs = new Map(["vita", "lio"].map((id) => [id, spec(id)])), both = stockEntries(specs, new Map(), ["vita", "vita-fein", "lio"]);
  assert.deepEqual(both.map((e) => [e.key, e.fine, versionsOf(e).map((v) => v.glb)]), [["lio", undefined, ["/lio.glb"]], ["vita", "/vita-fein.glb", ["/vita.glb", "/vita-fein.glb"]]]);
  const [own] = withDeliveries(both, [{ ...delivery("lio"), figure: { glb: "/x/lio.glb", fine: "/x/lio-fein.glb", spec: spec("lio") } }]);
  assert.deepEqual([own!.key, own!.fine], ["neu-lio", "/x/lio-fein.glb"]);
  // Als eigene Figur steht die feine nie in der Liste, auch nicht über die Adresse
  assert.equal(chooseFigure(both, readAddress(`?figur=${encodeURIComponent(versionsOf(own!)[1]!.key)}`).figure).key, "vita");
});

test("FA-DEV-29: Umschalten setzt keine Bewegung neu an, beide Fassungen bewegen sich immer gleich", () => {
  const said: Record<string, string[]> = { normal: [], fine: [] };
  const fake = (name: string): Body => {
    const say = (what: string) => (...args: unknown[]) => { said[name]!.push(`${what} ${args.map((a) => (typeof a === "object" ? "" : String(a))).join()}`); };
    return { entry: entries[0]!, root: new Object3D(), clips: [{ name: "idle", seconds: 2, stride: 0 }], triangles: 1, face: 1, staged: false, dress: say("dress"), play: say("play"), pose: say("pose"), beginWalk: say("beginWalk"), walk: say("walk"), update: say("update"), glow: say("glow") };
  };
  const versions = { normal: fake("normal"), fine: fake("fine") }, view: View = { ...START, turn: 0 }, fine: View = { ...view, detail: "fein" }, hero = createHero(versions, 0, view);
  hero.wear(versions, view);
  hero.update(0.5, view);
  const before = said.normal!.length, { time } = hero.clock;
  hero.set(fine, view);
  assert.deepEqual([hero.body === versions.fine, hero.clock.time, hero.clock.paused, said.normal!.length], [true, time, false, before]);
  hero.update(0.25, fine);
  // An einer angehaltenen Stelle rechnet nur die sichtbare, die andere holt es beim Umschalten nach
  const still: View = { ...fine, hold: 1 };
  hero.set(still, fine); hero.set({ ...still, hold: 1.5 }, still);
  assert.equal(said.fine!.length, said.normal!.length + 2);
  hero.set({ ...view, hold: 1.5 }, { ...still, hold: 1.5 });
  assert.deepEqual([hero.body === versions.normal, said.normal!.at(-1), said.fine!.at(-1)], [true, "pose idle,1.5,true", "pose idle,1.5,true"]);
  hero.set(fine, { ...view, hold: 1.5 });
  said.fine!.length = said.normal!.length = 0;
  hero.set(still, fine); hero.set(fine, still); hero.update(0.25, fine);
  hero.go([new Vector3(0, 0, 1)]); hero.update(0.1, fine);
  assert.deepEqual(said.fine, said.normal);
  assert.ok(["pose", "update", "beginWalk", "walk"].every((what) => said.fine!.some((s) => s.startsWith(what))));
  assert.deepEqual(versions.fine.root.position, versions.normal.root.position);
  // Ohne feine Fassung bleibt die normale stehen, auch wenn die Adresse die feine will
  hero.wear({ normal: versions.normal }, fine);
  assert.equal(hero.body, versions.normal);
});

test("FA-DEV-27: Bewegungen heißen deutsch, eine fehlende wird zum Stehen", () => {
  assert.deepEqual(["idle", "ohren-zu", "hast-du-alles"].map(clipName), ["Stehen", "Ohren zuhalten", "Hast du alles"]);
  assert.equal(chooseClip(["walk", "idle"], "fliegen"), "idle");
});

test("FA-DEV-27: Die ganze Figur passt ins Bild, die Kamera bleibt über dem Boden", () => {
  const { offset, target } = cameraStand({ zoom: 0, pitch: 0, circle: 0 }, { height: 2, face: 1.8, front: 0 });
  assert.ok(Math.tan((FOV * Math.PI) / 360) * offset[2] >= 1.1 && offset[0] === 0 && target[1] === 1);
  assert.ok(cameraStand({ zoom: 1, pitch: -8, circle: 90 }, { height: 0.5, face: 0.1, front: 0 }).offset[1] > 0);
  near(cameraStand({ zoom: 1, pitch: 0, circle: 0 }, { height: 2, face: 1.8, front: 0 }).target[1], 1.8);
});

test("FA-DEV-27: Beim Laufen kommt die Figur mit ihrem Tempo am Ziel an und wendet sich zurück", () => {
  const walker = createWalker(), goal = new Vector3(0, 0, 2);
  walker.put(new Vector3(), 0);
  walker.go([goal], 1);
  for (let i = 0; i < 60; i++) walker.update(1 / 60, 0);
  assert.ok(walker.walking && walker.position.z > 0.6 && walker.position.z < 1.1);
  for (let i = 0; i < 150; i++) walker.update(1 / 60, 1);
  near(walker.position.distanceTo(goal), 0, 0.01);
  near(walker.yaw, 1, 0.01);
  assert.ok(!walker.walking);
});

test("FA-DEV-27: Nur bei langsamer Grafik und nur in Bewegung wird gespart, der Stillstand bleibt nativ", () => {
  const run = (allowed: boolean, seconds: number) => { const s = createSharpness(allowed); for (let i = 0; i < 60; i++) s.next(seconds, true); return [s.next(seconds, true), s.next(seconds, false)]; };
  assert.deepEqual(run(true, 1 / 12), [false, true]);
  assert.deepEqual(run(true, 1 / 60), [true, true]);
  assert.deepEqual(run(false, 1 / 12), [true, true]);
});

test("FA-DEV-27: Direkt nach dem Wechsel gelten schon die Bewegungen der neuen Figur, nicht die der vorigen", () => {
  const regina = { clips: ["idle", "lampe-loeschen"] }, lio = { clips: ["idle"] };
  const show = { versions: (key: string) => (key === "lio" ? { normal: lio } : undefined), hero: { body: regina } };
  assert.equal(bodyFor(show, "lio"), lio);
  assert.equal(bodyFor(show, "laedt-nicht"), regina, "Lädt die gewählte nicht, steht die vorige im Bild");
});
