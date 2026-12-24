import assert from "node:assert/strict";
import { test } from "node:test";
import { Color, Group, Mesh, MeshStandardNodeMaterial, Scene, Texture, Vector3, type DirectionalLight, type Light, type NodeMaterial, type Object3D, type SpotLight } from "three/webgpu";
import { lights as lightsNode } from "three/tsl";
import { createStage, type Stage } from "../../world/stage.ts";
import { content, worlds } from "../../world/testWorld.ts";
import { createFlashes } from "../effects/flashes.ts";
import { BLEND, GREY_FIGURES } from "./figureLight.ts";
import { attachLights, showOnly, type AttachedLight } from "./roomLight.ts";
import { RoomMirrorNode } from "./roomMirror.ts";
import { ROOMS, WERKSTATT } from "./testRooms.ts";
import type { LightSpec } from "./values.ts";

// Der Graukasten malt seine Schilder auf eine Leinwand. Node hat keine, für die Lampen ist sie gleichgültig.
const pen = new Proxy({}, { get: (_, key) => (key === "measureText" ? () => ({ width: 10 }) : () => {}), set: () => true });
Object.assign(globalThis, { document: { createElement: () => ({ width: 1, height: 1, getContext: () => pen }) } });

const OTHER = "maschinenraum";
/** Echte Bühne mit allen Räumen als Graukasten, `active` ist der Raum, in dem Lio steht. */
function setup(active: string) {
  const scene = new Scene(), stage = createStage({ scene, content, worlds, assets: new Map(), onHit() {} });
  stage.setActive(active);
  const figure = new Group(), body = new Mesh(undefined, new MeshStandardNodeMaterial());
  figure.add(body);
  scene.add(figure);
  stage.prepare(figure, "shared");
  return { scene, stage, body };
}
const worldOf = (o: Object3D) => o.getWorldPosition(new Vector3());
const near = (a: Vector3, b: Vector3, what: string) => assert.ok(a.distanceTo(b) < 1e-6, `${what}: ${a.toArray().join(" / ")} statt ${b.toArray().join(" / ")}`);
const named = (lights: readonly Light[], name: string) => { const l = lights.find((x) => x.name === name); assert.ok(l, `Lampe ${name}`); return l; };

/** Weltlage aus dem Rahmen des Raums gerechnet, unabhängig vom Szenenbaum. */
function expected([x, y, z]: readonly [number, number, number], room = WERKSTATT.room): Vector3 {
  const { position: [px, py, pz], rotationY } = worlds.get(room)!.frame, a = (rotationY * Math.PI) / 180;
  return new Vector3(px + x * Math.cos(a) + z * Math.sin(a), py + y, pz - x * Math.sin(a) + z * Math.cos(a));
}
/** Alle Lampen stehen samt Ziel dort, wo der verschobene und gedrehte Raum sie haben will. */
function checkPlaces(lights: readonly Light[], specs: typeof WERKSTATT.lights) {
  for (const spec of specs) {
    const light = named(lights, spec.name);
    near(worldOf(light), expected(spec.position), spec.name);
    if (spec.target) near(worldOf((light as DirectionalLight).target), expected(spec.target), `Ziel von ${spec.name}`);
  }
  const up = worldOf(lights[0]!).normalize();
  assert.ok(up.y > 0.9999, `Grundlicht kippt: ${up.toArray().join(" / ")}`);
}
/** Auf den Figurenplätzen leuchtet genau das, was `specs` verlangen, richtig gestellt und gefärbt. */
function checkFigures(lights: readonly Light[], room: string, specs: readonly LightSpec[]) {
  const lit = lights.slice(1).filter((l) => l.name !== "blitz" && l.intensity > 0) as (DirectionalLight | SpotLight)[];
  assert.equal(lit.length, specs.length, `Lampen in ${room}`);
  for (const spec of specs) {
    const light = lit.find((l) => l.color.getHex() === spec.color && Math.abs(l.intensity - spec.intensity) < 1e-9);
    assert.ok(light, `${spec.name} in ${room}`);
    if (spec.type !== "sun") { near(worldOf(light), expected(spec.position, room), spec.name); assert.equal((light as SpotLight).distance, spec.range); assert.equal((light as SpotLight).decay, spec.decay); continue; }
    const to = (a: Vector3, b: Vector3) => a.sub(b).normalize();
    near(to(worldOf(light), worldOf(light.target)), to(expected(spec.position, room), expected(spec.target!, room)), `Richtung von ${spec.name}`);
  }
  assert.ok(worldOf(lights[0]!).normalize().y > 0.9999, "Grundlicht kippt");
}
/** Ohne Lichtdatei: Was nur in ihr steht, wird keine Lampe. */
const LAMPS = WERKSTATT.lights.filter((l) => !l.bakedOnly);
const INSIDE = [...LAMPS.filter((l) => !l.roomOnly), ...WERKSTATT.figures];
const specsOf = (room: string) => (room === WERKSTATT.room ? INSIDE : GREY_FIGURES.lights);
/** Wie im Spiel: Der Raum wechselt an der Schwelle, danach laufen Bilder. */
const cross = (stage: Stage, light: AttachedLight, to: string, seconds = BLEND * 1.1) => { stage.setActive(to); light.figures.follow(to); for (let t = 0; t < seconds; t += 1 / 60) light.figures.update(1 / 60); stage.scene.updateMatrixWorld(); };
/** Wege durch alle fünf Räume, hin und zurück */
const TOUR = ["galerie", "foyer", "werkstatt", "foyer", "maschinenraum", "foyer", "buehne", "foyer", "werkstatt", "foyer"];

test("FA-E-39: ein Spiel ohne einen Raum mit eigenem Licht hängt sich ohne Meldung ein", (t) => {
  const said = t.mock.method(console, "error", () => {}), { stage } = setup("foyer"), grey = stage.lights("foyer"), before = stage.lamps.children.length;
  attachLights(stage, []);
  assert.equal(said.mock.callCount(), 0);
  assert.deepEqual([stage.lights("foyer"), stage.lamps.children.length], [grey, before]);
});

for (const start of [WERKSTATT.room, OTHER, "foyer"]) test(`FA-E-34: Lampen stehen in den Achsen der Werkstatt, Start in ${start}`, () => {
  const { rotationY, position } = worlds.get(WERKSTATT.room)!.frame;
  assert.ok(rotationY !== 0 && Math.hypot(...position) > 1, "Der Test braucht einen gedrehten, verschobenen Raum");
  const { stage } = setup(start), light = attachLights(stage, [WERKSTATT]), { room } = light.rigs.get(WERKSTATT.room)!;
  assert.deepEqual(stage.lights(WERKSTATT.room), room);
  checkPlaces(room, LAMPS);
  assert.equal(room.length, 1 + LAMPS.length);
  checkFigures(stage.lights("shared"), start, specsOf(start));
  // Aufnahmepunkt der Spiegelungen, wie index.ts ihn rechnet
  near(stage.room(WERKSTATT.room).group.localToWorld(new Vector3(...WERKSTATT.environment.from)), expected(WERKSTATT.environment.from), "Aufnahmepunkt");
});

test("FA-E-34: Figurenlicht hat nach jedem Durchgang die Werte des neuen Raums, die Lampen der Werkstatt bleiben stehen", () => {
  const { stage } = setup("foyer"), grey = stage.lights(WERKSTATT.room), light = attachLights(stage, [WERKSTATT]), { room } = light.rigs.get(WERKSTATT.room)!;
  // Grundlicht, zwei Schattenplätze, drei Sonnen, drei Lampen, ein Blitz
  assert.equal(light.figures.lights.length, 10);
  for (const to of TOUR) {
    cross(stage, light, to);
    checkFigures(stage.lights("shared"), to, specsOf(to));
    checkPlaces(room, LAMPS);
  }
  light.detach();
  assert.deepEqual(stage.lights(WERKSTATT.room), grey);
});

test("FA-E-34: Lichtplätze: Raumwechsel durch alle fünf Räume ändert weder Lampen noch Lichtschlüssel noch Materialversionen", () => {
  assert.deepEqual([...new Set(TOUR)].sort(), [...worlds.keys()].sort(), "Der Weg muss jeden Raum enthalten");
  const { scene, stage } = setup("foyer"), flashes = createFlashes(stage), light = attachLights(stage, [WERKSTATT]);
  const flash = flashes.add(WERKSTATT.room, undefined);
  flashes.update();
  light.setMirror(WERKSTATT, new Texture());
  const materials = () => { const out = new Map<string, string>(); scene.traverse((o) => { for (const m of [(o as Mesh).material ?? []].flat() as NodeMaterial[]) out.set(m.uuid, `${m.version} ${m.envNode?.uuid} ${m.lightsNode?.uuid}`); }); return out; };
  const groups = [...worlds.keys(), "shared"];
  // three zählt für seinen Schlüssel alle sichtbaren Lampen der Szene (RenderList), dazu die Lampen am Material. In der Szene steht keine.
  const visible = () => { const out: Light[] = []; scene.traverseVisible((o) => { if ((o as Light).isLight) out.push(o as Light); }); return out; };
  const keyOf = (lights: readonly Light[]) => (lightsNode([...lights]) as unknown as { customCacheKey(): number }).customCacheKey();
  const state = () => ({ lists: groups.map((g) => stage.lights(g).map((l) => l.id)), keys: [...groups.map((g) => keyOf(stage.lights(g))), keyOf(visible())], materials: materials(), flags: stage.lights("shared").map((l) => [l.castShadow, l.visible]) });
  stage.show(["foyer"]);
  const before = state();
  assert.deepEqual(visible(), [], "Lampen stehen neben der Szene");
  let from = "foyer";
  for (const to of TOUR) {
    stage.show([from, to]);
    assert.deepEqual(state(), before, `Anfang ${from} → ${to}`);
    stage.setActive(to);
    light.figures.follow(to);
    for (let i = 0; i < 45; i++) { flash.intensity = i % 7; light.figures.update(1 / 60); flashes.update(); if (i % 9 === 0) assert.deepEqual(state(), before, `Bild ${i} ${from} → ${to}`); }
    stage.show([to]);
    assert.deepEqual(state(), before, `Ende ${from} → ${to}`);
    from = to;
  }
});

test("FA-E-34: Lichtplätze: Der Übergang ist weich, auch wenn Lio mittendrin umkehrt", () => {
  const { stage } = setup("foyer"), light = attachLights(stage, [WERKSTATT]);
  light.setMirror(WERKSTATT, new Texture());
  const { lights } = light.figures, all = () => lights.map((l) => l.intensity), most = Math.max(...INSIDE.map((l) => l.intensity));
  let last = all(), frames = 0;
  const step = () => { light.figures.update(1 / 60); const now = all(); now.forEach((v, i) => assert.ok(Math.abs(v - last[i]!) < most * 0.05, `Platz ${i} springt von ${last[i]} auf ${v}`)); const moved = now.some((v, i) => v !== last[i]); last = now; return moved; };
  light.figures.follow(WERKSTATT.room);
  assert.deepEqual(all(), last, "An der Schwelle springt nichts");
  for (let i = 0; i < 15; i++) step();
  light.figures.follow("foyer");
  while (step()) frames++;
  assert.ok(frames >= 34 && frames <= 37, `${frames} Bilder statt etwa ${BLEND * 60}`);
  checkFigures(lights, "foyer", specsOf("foyer"));
});

const more = (count: number): LightSpec[] => Array.from({ length: count }, (_, i) => ({ name: `lampe${i}`, type: "point", position: [i, 1, 0], color: 0x100 + i, intensity: 100 + i }));

test("FA-E-34: Lichtplätze: Zu viele Figurenlampen melden sich beim Laden mit Raum und Namen", () => {
  const { stage } = setup("foyer");
  assert.throws(() => attachLights(stage, [{ ...WERKSTATT, lights: [...WERKSTATT.lights, ...more(4)] }], { baked: () => true }), /light\.slots-full: „werkstatt“ will 4 .*lampe3/);
});

test("FA-E-34: Ohne Lichtdatei startet das Spiel auch mit zu vielen Lampen, die stärksten bleiben, eine Meldung nennt den Rest", (t) => {
  const { stage } = setup(WERKSTATT.room), warn = t.mock.method(console, "warn", () => {}), dark: LightSpec = { ...WERKSTATT.lights[0]!, name: "nebensonne", intensity: 1 }, bright: LightSpec = { ...dark, name: "gegensonne", intensity: 30 };
  const { figures, doors, rigs } = attachLights(stage, [{ ...WERKSTATT, lights: [...WERKSTATT.lights, ...more(9), dark, bright] }]);
  assert.equal(rigs.get(WERKSTATT.room)!.shadows.length, 3, "Der Raum selbst hat eine freie Liste und verliert nichts");
  for (const { lights } of [figures, doors]) {
    assert.deepEqual(lights.filter((l) => l.name.startsWith("lampe-")).map((l) => l.intensity), [106, 107, 108]);
    assert.deepEqual(lights.slice(1, 3).map((l) => l.intensity), [WERKSTATT.lights[0]!.intensity, 30], "Das Hauptlicht bleibt auf seinem Platz");
  }
  const said = warn.mock.calls.map((c) => String(c.arguments[0])).filter((m) => m.startsWith("light.slots-short"));
  assert.equal(said.length, 1);
  assert.match(said[0]!, /werkstatt \(.*lampe5, nebensonne/);
  assert.doesNotMatch(said[0]!, /lampe6|gegensonne/);
});

for (const first of ["Blitze", "Licht"]) test(`FA-E-34: Blitzlichter überleben den Raumwechsel, ${first} zuerst`, () => {
  const { stage } = setup(WERKSTATT.room);
  let flashes = first === "Blitze" ? createFlashes(stage) : undefined;
  const add = () => { const f = flashes!.add(WERKSTATT.room, undefined); f.position.set(7, 0.8, 1); return f; };
  let flash = flashes && add();
  flashes?.update();
  const light = attachLights(stage, [WERKSTATT]), { room } = light.rigs.get(WERKSTATT.room)!;
  flashes ??= createFlashes(stage);
  flash ??= add();
  for (const to of [WERKSTATT.room, OTHER, WERKSTATT.room, "foyer", WERKSTATT.room]) {
    cross(stage, light, to);
    flash.intensity = 9;
    flashes.update();
    const own = stage.lights(WERKSTATT.room).filter((l) => l.name === "blitz"), shared = stage.lights("shared").filter((l) => l.name === "blitz");
    assert.deepEqual(own.map((l) => l.intensity), [9], `Raumblitz nach ${to}`);
    near(worldOf(own[0]!), expected([7, 0.8, 1]), `Raumblitz nach ${to}`);
    assert.equal(shared.length, 1, `Figurenblitz nach ${to}`);
    assert.equal(shared[0]!.intensity, 9);
    near(worldOf(shared[0]!), expected([7, 0.8, 1]), `Figurenblitz nach ${to}`);
    for (const l of room) assert.ok(stage.lights(WERKSTATT.room).includes(l), l.name);
    // Auch nachdem die Blitze die Gruppen neu gesetzt haben, stehen alle Lampen richtig.
    checkPlaces(room, LAMPS);
  }
});

/** Die beiden Seiten einer Tür in der Spiegelung von Figuren und Türen */
const doorSides = (node: NodeMaterial["envNode"]) => { const { aNode, bNode } = node as unknown as Record<"aNode" | "bNode", RoomMirrorNode>; return [aNode, bNode]; };

test("FA-E-34: Spiegelung: In der Tür spiegelt jede Seite ihren Raum, danach alles den neuen", () => {
  const { stage, body } = setup("foyer"), foyer = ROOMS.find((r) => r.room === "foyer")!, light = attachLights(stage, [WERKSTATT, foyer]), [hall, shop] = [new Texture(), new Texture()];
  light.setMirror(WERKSTATT, shop); light.setMirror(foyer, hall);
  const { envNode, version } = body.material as NodeMaterial, sides = () => doorSides(envNode).map((m) => m.value);
  assert.deepEqual(sides(), [hall, hall]);
  light.figures.between("foyer", WERKSTATT.room);
  assert.deepEqual(sides(), [hall, shop]);
  light.figures.follow(WERKSTATT.room);
  assert.deepEqual(sides(), [hall, shop], "auf der Schwelle ändert sich nichts");
  light.figures.arrive(WERKSTATT.room);
  assert.deepEqual(sides(), [shop, shop]);
  assert.deepEqual([(body.material as NodeMaterial).envNode, body.material.version], [envNode, version], "kein neues Programm");
});

test("FA-E-34: Spiegelungen gelten nur in der Werkstatt und für Figuren, solange Lio dort ist", () => {
  const { stage, body } = setup(WERKSTATT.room), light = attachLights(stage, [WERKSTATT]), home = stage.room(WERKSTATT.room).group;
  const used = (root: Object3D, lit = true) => { const out = new Set<unknown>(); root.traverse((o) => { const m = (o as Mesh).material as NodeMaterial & { isMeshStandardNodeMaterial?: true } | undefined; if (m && !Array.isArray(m) && (m.isMeshStandardNodeMaterial === true) === lit) out.add(m.envNode); }); return [...out]; };
  light.setMirror(WERKSTATT, new Texture());
  const own = used(home), node = (body.material as NodeMaterial).envNode;
  assert.ok(own.length === 1 && own[0], "Werkstatt spiegelt");
  assert.deepEqual(used(home, false), [null], "Fenster und Schilder bleiben unbeleuchtet");
  const rooms = [...stage.rooms.values()].filter((r) => r.id !== WERKSTATT.room).flatMap((r) => used(r.group));
  assert.ok(rooms.length > 0 && rooms.every((e) => e === null), "andere Räume");
  const strength = () => doorSides(node).map((m) => m.strength.value), { intensity } = WERKSTATT.environment;
  assert.deepEqual(strength(), [intensity, intensity]);
  cross(stage, light, OTHER);
  assert.deepEqual(strength(), [0, 0]);
  assert.equal((body.material as NodeMaterial).envNode, node);
  assert.deepEqual(used(home), own);
  cross(stage, light, WERKSTATT.room);
  assert.deepEqual(strength(), [intensity, intensity]);
  light.detach();
  assert.deepEqual(used(home), [null]);
});

test("FA-E-34: Spiegelung kommt später: Nach der leeren ändern Aufnahme und Stärke nur Werte, kein Material wird neu gebaut", () => {
  const { scene, stage } = setup(WERKSTATT.room), light = attachLights(stage, [WERKSTATT]), full = new Texture();
  light.setMirror(WERKSTATT, new Texture(), 0);
  const materials = () => { const out: string[] = []; scene.traverse((o) => { for (const m of [(o as Mesh).material ?? []].flat() as NodeMaterial[]) out.push(`${m.uuid} ${m.version} ${m.envNode?.uuid}`); }); return out; };
  // In der Werkstatt ein Knoten, an Figuren und Türen einer je Seite der Tür
  const mirrored = () => { const out = new Set<NodeMaterial["envNode"]>(); scene.traverse((o) => { for (const m of [(o as Mesh).material ?? []].flat() as NodeMaterial[]) if (m.envNode) out.add(m.envNode); }); return [...out].flatMap((n) => (n instanceof RoomMirrorNode ? [n] : doorSides(n))).map((m) => [m.value === full, m.strength.value]); };
  const before = materials(), { intensity } = WERKSTATT.environment;
  assert.ok(mirrored().length >= 2 && mirrored().every(([, strength]) => strength === 0), "vor der Aufnahme dunkel");
  light.setMirror(WERKSTATT, full);
  assert.deepEqual(materials(), before);
  assert.ok(mirrored().every(([texture, strength]) => texture && strength === intensity), "danach in voller Stärke");
});

test("FA-E-34: Aufnahme sieht nur die Werkstatt und stellt die Sichtbarkeit wieder her", () => {
  const { scene, stage } = setup("foyer"), { group } = stage.room(WERKSTATT.room);
  stage.show(["foyer"]);
  const state = () => { const out: boolean[] = []; scene.traverse((o) => out.push(o.visible)); return out; };
  const before = state();
  assert.equal(group.visible, false);
  const seen = showOnly(scene.children, group, () => scene.children.filter((o) => o.visible));
  assert.deepEqual(seen, [group]);
  assert.deepEqual(state(), before);
  assert.throws(() => showOnly(scene.children, group, () => { throw new Error("Grafik weg"); }), /Grafik weg/);
  assert.deepEqual(state(), before);
});

test("FA-E-34: Nachts scheint der Mond auf Figuren, Türen bekommen ihn nicht, und das Umschalten baut nichts neu", () => {
  const { stage } = setup("foyer"), values = ROOMS.find((v) => v.room === "foyer")!, mond = values.lights.find((l) => l.name === "mond")!, host = values.lights.find((l) => l.name === "opaion")!;
  let night = 0;
  const level = (_: string, name: string) => (name === "opaion" ? 1 - night : 1);
  const share = (_: string, name: string, color: Color) => { if (name !== "opaion") return undefined; color.set(night ? mond.color : host.color); return night ? mond.intensity / host.intensity : 1; };
  const light = attachLights(stage, ROOMS, { level, share, baked: () => true }), seat = (g: AttachedLight["figures"]) => named(g.lights, "haupt");
  const lamps = [...light.figures.lights], run = () => { light.figures.update(1); light.doors.update(1); };
  run();
  assert.deepEqual([seat(light.figures).intensity, seat(light.doors).intensity], [host.intensity, host.intensity], "Tag");
  night = 1; run();
  assert.ok(Math.abs(seat(light.figures).intensity - mond.intensity) < 1e-9);
  assert.equal(seat(light.figures).color.getHex(), new Color(mond.color).getHex());
  assert.equal(seat(light.doors).intensity, 0, "Türen gehören zum Raum, der ist so freigegeben");
  assert.deepEqual([...light.figures.lights], lamps);
});
