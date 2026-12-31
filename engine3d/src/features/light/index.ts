// Licht im Spiel, für jeden Raum mit `look` (rooms.ts). Alle anderen haben das Graukastenlicht (src/world/greyLight.ts).
// Aufbau und Einregeln: docs/licht-und-bild.md.
//
// Hat ein Raum eine Lichtdatei (`npm run licht`), kommt alles Ruhende daraus: Grundlicht, Abpraller und jede Lampe mit
// `bake: "full"`. Im Raum rechnen dann nur noch die übrigen Lampen. Ohne Datei oder mit `licht=alt` rechnen alle.
//
// So bekommt ein Raum Licht:
// 1. Werte in `world3d/<raum>/lights.json` anlegen (`look` und `lights`, siehe values.ts) und
//    backen. Raumlampen, Schatten, Spiegelung und Figurenlicht entstehen daraus, am Code ändert sich nichts.
// 2. Figuren und Gegenstände bekommen alle `lights` ohne `roomOnly` und `bakedOnly`, alle `figures` und das Licht der
//    Messpunkte. Türen nehmen das Licht der Wand daneben. Räume, Figuren und Türen haben feste Lampenplätze (seats.ts). Wer
//    mehr angibt, bekommt den Fehler `light.slots-full`, schon in `npm run check`.
//    `mainLight(room)` gibt das Hauptlicht heraus, auch schon bevor dieses Paket startet (Lichtbahnen). Es leuchtet nicht
//    selbst, sondern gibt dem Platz `haupt` seine Schattenkamera (slotShadow.ts).
// 3. Schaltbar wird eine Lampe über ein Drive `{ "do": "light", "light": "<name>" }` in world3d. Rampe und Flackern kommen vom
//    Leuchten desselben Teils (levels.ts). Mit `layer` und `bake: "full"` steckt sie samt Abprallern in der Lichtdatei.
//    `rotate` dreht eine Lampe mit einer Bewegung mit, samt Schatten (turning.ts), `carried` trägt sie in der Hand (carried.ts).
// 4. Je Raum: Kommt er, gibt er Werte auf seinen Platz (src/world/seats.ts), geht er, bleiben Lampen, Ziele und Knoten dort für
//    den nächsten stehen. Nur `bakeRoom`, Pegel und Messpunkte gehören dem Raum.
// 5. Farbwelten (palette.ts) färben Lampen mit `role`, den Putz und die Lichtkante aller Räume je Kapitel um: einmal je Bild gefragt, nur beim Wechsel gerechnet.
// 6. Flackern und Dimmen im Betrieb ändert nur Werte (`intensity`, `color`, Lage) oder das Gewicht einer Schicht
//    (`mixer.set`). `castShadow`, `visible`, `setLights` und `needsUpdate` bauen Programme neu und lassen das Bild stocken.
import { Color, Vector3, type Mesh, type Object3D } from "three/webgpu";
import type { Feature } from "../../world/context.ts";
import { createLeap } from "../../world/leap.ts";
import { undoableSteps } from "../../world/undoable.ts";
import { openAir } from "../../render/baked/air.ts";
import { switchBaked } from "../../render/baked/attach.ts";
import type { Mixer } from "../../render/baked/mixer.ts";
import { createProbeLight, type ProbeRoom } from "../../render/baked/probes.ts";
import { bakedLight } from "../../render/baked/sample.ts";
import { setEdgeColor } from "../../materials/surface.ts";
import { createCapture } from "../../render/capture.ts";
import { settleShaders } from "../../render/sameShaders.ts";
import { bakeRoom, checkFresh } from "./bakeRoom.ts";
import { blends } from "./blending.ts";
import { createCarried, lampPlace } from "./carried.ts";
import { createLevels, lampLevel, sharedLight } from "./levels.ts";
import { putGlass } from "./glass.ts";
import { forgetMainLight, mainLight } from "./mainLight.ts";
import { createMirrors } from "./mirrors.ts";
import { createPaletteSwitch } from "./palette.ts";
import { rideLight } from "./rideLight.ts";
import { attachLights } from "./roomLight.ts";
import { litPalettes, litRooms } from "./rooms.ts";
import { partnerOf } from "./shared.ts";
import { createShoot, mirrorTarget } from "./shoot.ts";
import { sunOf } from "./stands.ts";
import { createTurning } from "./turning.ts";
import { placeLamps, type LightSpec, type RoomLight } from "./values.ts";

export { mainLight, mainLightRooms } from "./mainLight.ts";

const light: Feature = ({ host, stage, scene, renderer, pipeline, events, baked, held }) => {
  settleShaders(renderer);
  /** Geltende Farbwelt. Schon hier gefragt: So steht nach dem Laden der erste Raum gleich richtig, auch wenn ein Kapitel seine Flags erst beim Start setzt (`opening`). */
  const palette = createPaletteSwitch(litPalettes(), litRooms(), () => host.runtime.state);
  palette.update();
  setEdgeColor(palette.edge);
  /** Werte der Räume, die stehen, samt Lampen an Knoten ihrer GLB. `joint`: Wer sich mit einer anderen Lampe die Öffnung teilt (`with`), scheint auch auf Figuren: in der Rotunde nachts der Mond. */
  type Lit = { values: RoomLight; specs: Map<string, LightSpec>; joint: Map<string, LightSpec> };
  const lit = new Map<string, Lit>(), named = (specs: readonly LightSpec[]) => new Map(specs.map((l) => [l.name, l] as const)), tint = new Color();
  const level = (room: string, name: string) => { const r = lit.get(room); return r ? lampLevel(r.values, stage.room(room).drives, r.specs.get(name) ?? { name }) : 1; };
  const share = (room: string, name: string, color: Color) => { const r = lit.get(room), host = r?.joint.get(name); return r && host && sharedLight(r.values, stage.room(room).drives, host, color, tint, true) / host.intensity; };
  // Türen folgen einer Sonne mit Ständen, sonst stünden sie nach dem ersten im Dunkeln.
  const shareDoors: typeof share = (room, name, color) => { const r = lit.get(room); return r && sunOf(r.values, { name }) ? share(room, name, color) : undefined; };
  const attached = attachLights(stage, [], { level, share, shareDoors, main: mainLight, baked: (room) => baked.has(room) }), { figures, doors } = attached, probes = createProbeLight(), mirrors = createMirrors();
  /** In diesem Bild steht nach dem Überspringen alles am Ziel. Dann warten auch die Pegel nicht auf ihren Takt, sonst blitzte nach dem Schnitt das alte Licht. */
  let caught = false;
  const leap = createLeap(events), offs = [events.on("caughtUp", () => { caught = true; }), events.on("transit", (e) => { for (const g of [figures, doors]) rideLight(g, e); mirrors.pause(e.phase !== "end"); })];
  const capture = createCapture(renderer, () => pipeline.scenePass), bakedRooms: ProbeRoom[] = [], greeted = new WeakSet<Object3D>(), plain = bakedLight();

  /** Hat irgendein Raum eine Lichtdatei? Dann bekommen Figuren und Türen Messpunkte sofort, notfalls mit Gewicht 0: Sonst übersetzten sie neu, sobald der Raum kommt, und das Bild stünde Sekunden. */
  const early = litRooms().some(({ room }) => stage.bakes(room));
  /** Figuren, Gegenstände und Türen nehmen als Ganzes die Messpunkte. Welche dazukamen, weiß nur die Szene. */
  const greet = () => {
    attached.greet();
    if (bakedRooms.length || early) for (const { object, door } of attached.wanderers()) {
      if (greeted.has(object)) continue;
      greeted.add(object);
      switchBaked(object, plain, false);
      probes.add(object, { rooms: bakedRooms, direct: door !== undefined, ...(door === undefined ? {} : { door }) });
    }
  };
  /** Ein Raum ohne eigenes Licht, vor dem ersten mit: Aus demselben Grund gibt es auch die Spiegelung schon, leer und mit Stärke 0. */
  const unlit = (id: string) => { if (litRooms().length && !figures.environment) attached.blank(mirrorTarget(stage.seat(id), capture).texture); greet(); };
  return {
    // Scheitert der Raum mittendrin, darf nichts von ihm stehen bleiben: Figuren- und Türlicht fragten ihn sonst in jedem Bild.
    room: (room) => undoableSteps(function* (later) {
      later(palette.followPainted(room.group));
      const raw = litRooms().find((r) => r.room === room.id);
      if (!raw) { unlit(room.id); return {}; }
      const { group, drives, node, id } = room, file = baked.get(id);
      if (file) checkFresh(id, file);
      const target = mirrorTarget(stage.seat(id), capture);
      group.updateWorldMatrix(true, true);
      const { values, missing } = placeLamps(raw, (name) => { const o = node(name); return o && group.worldToLocal(o.getWorldPosition(new Vector3())).toArray(); });
      if (missing.length) console.warn(`light.node-missing: In „${id}“ fehlen Knoten für ${missing.join(", ")}, die Lampen bleiben aus`);
      if (!file) later(() => forgetMainLight(id));
      later(() => { lit.delete(id); attached.leave(id); });
      const { version } = palette;
      const specs = named([...values.figures, ...values.lights]);
      later(putGlass(values, node));
      attached.enter(values);
      lit.set(id, { values, specs, joint: named(values.lights.filter((l) => values.lights.some((o) => partnerOf(o) === l.name))) });
      yield "Licht: Lampen";
      const bake = file && bakeRoom(renderer, stage, room, file, raw), lamps = attached.rigs.get(id)!.room;
      if (bake) later(() => { probes.drop(bake.room); bake.mixer.dispose(); });
      yield "Licht: Datei";
      const levels = createLevels(values, drives, { lights: lamps, ...(bake ? { mixer: bake.mixer, layers: file.file.layers } : {}), shown: () => group.visible, seat: (host, before, spec) => attached.seat(id, host, before, spec), move: (host, position, target) => attached.move(id, specs.get(host)!, position, target), night: (now) => node("pivot:himmel")?.traverse((o) => { o.userData.night = now; }) });
      levels.update(0, true);
      later(palette.followPlaster(raw, () => stage.library(id).params("putz").tint.value));
      later(palette.follow(raw, version, () => { attached.paint(values); levels.paint(); bake?.dye(); }));
      if (bake) yield* bake.mixer.uploading();
      bake?.mixer.update();
      // Alles andere nimmt die Messpunkte: Bewegtes und Graukästen je Netz.
      if (bake) { group.traverse((o) => { if ((o as Mesh).isMesh) probes.add(o, { rooms: [bake.room], direct: true }); }); bakedRooms.push(bake.room); later(() => void bakedRooms.splice(bakedRooms.indexOf(bake.room), 1)); later(openAir(bake.room)); }
      yield "Licht: Messpunkte";
      const carried = createCarried(values, { held: (by, out) => { const place = held.of(id, by.give); return place && group.worldToLocal(lampPlace(by, place, out)); }, level: (spec) => level(id, spec.name), shown: () => group.visible, move: (spec, position, target) => attached.move(id, spec, position, target) });
      const turning = createTurning([values], () => room, attached.aim);
      // Erst leer und mit Stärke 0: So stehen die Materialien schon beim ersten Übersetzen fertig da. Aufgenommen wird der Raum,
      // sobald seine Programme stehen (`warmed`).
      attached.setMirror(values, target.texture, 0);
      greet();
      later(() => mirrors.leave(id));
      mirrors.enter({ values, drives, gliding: () => levels.gliding(), palette: () => palette.countOf(raw), shoot: createShoot({ scene, stage, room, values, capture, target, attached, before() { levels.update(0, true); bake?.mixer.update(); } }) });
      return { update({ dt }) { levels.update(dt, caught); carried.update(dt); turning.update(); } };
    }),
    warmed: (room) => mirrors.first(room),
    update({ dt }) {
      if (palette.update()) setEdgeColor(palette.edge);
      pipeline.followLight(dt > 0 && blends(stage.rooms.values()));
      const skip = leap.take();
      if (skip > 0) probes.place();
      figures.update(dt); doors.update(dt); probes.update(stage.active.group, dt + skip); for (const r of bakedRooms) (r.mixer as Mixer).update(); mirrors.update(stage.active.id); caught = false;
    },
    dispose() { pipeline.followLight(false); for (const off of offs) off(); leap.dispose(); attached.detach(); probes.dispose(); capture.dispose(); setEdgeColor(); },
  };
};
export default light;
