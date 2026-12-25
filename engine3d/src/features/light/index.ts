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
//    `rotate` dreht eine Lampe mit einer Bewegung mit, samt Schatten (turning.ts).
// 4. Flackern und Dimmen im Betrieb ändert nur Werte (`intensity`, `color`, Lage) oder das Gewicht einer Schicht
//    (`mixer.set`). `castShadow`, `visible`, `setLights` und `needsUpdate` bauen Programme neu und lassen das Bild stocken.
import { Color, Quaternion, Vector3, type Mesh } from "three/webgpu";
import type { Feature } from "../../world/context.ts";
import { mainLight } from "./mainLight.ts";
import { openAir } from "../../render/baked/air.ts";
import { attachBaked, switchBaked } from "../../render/baked/attach.ts";
import { releaseLight } from "../../render/baked/lightFile.ts";
import { createMixer, type Mixer } from "../../render/baked/mixer.ts";
import { createCapture } from "../../render/capture.ts";
import { settleShaders } from "../../render/sameShaders.ts";
import { withoutShadowCache } from "../../render/shadowCache.ts";
import { createProbeLight, type ProbeRoom } from "../../render/baked/probes.ts";
import { bakedLight } from "../../render/baked/sample.ts";
import { seatLight } from "../../render/baked/seatLight.ts";
import { partnerOf } from "./shared.ts";
import { sunOf } from "./stands.ts";
import { createFlames } from "./flames.ts";
import { createLevels, lampLevel, sharedLight, type RoomLevels } from "./levels.ts";
import { createMirrors } from "./mirrors.ts";
import { attachLights, showOnly } from "./roomLight.ts";
import { litRooms } from "./rooms.ts";
import { createTurning } from "./turning.ts";
import { placeLamps } from "./values.ts";
import { METERS_PER_UNIT } from "../../world/roomFrame.ts";
import { DEFAULT_OUTLINE } from "../../world/roomShape.ts";
import { createLeap } from "../../world/leap.ts";
import { rideLight } from "./rideLight.ts";

export { mainLight, mainLightRooms } from "./mainLight.ts";

const light: Feature = ({ stage, scene, renderer, pipeline, events, baked }) => {
  settleShaders(renderer);
  const rooms = litRooms().map((v) => {
    const { group, node } = stage.room(v.room), { values, missing } = placeLamps(v, (name) => { const o = node(name); if (!o) return undefined; group.updateWorldMatrix(true, true); return group.worldToLocal(o.getWorldPosition(new Vector3())).toArray(); });
    if (missing.length) console.warn(`light.node-missing: In „${v.room}“ fehlen Knoten für ${missing.join(", ")}, die Lampen bleiben aus`);
    return values;
  });
  const valuesOf = new Map(rooms.map((v) => [v.room, v] as const)), specOf = new Map(rooms.map((v) => [v.room, new Map([...v.figures, ...v.lights].map((l) => [l.name, l] as const))] as const));
  const level = (room: string, name: string) => { const v = valuesOf.get(room); return v ? lampLevel(v, stage.room(room).drives, specOf.get(room)!.get(name) ?? { name }) : 1; };
  // Wer sich mit einer anderen Lampe die Öffnung teilt (`with`), scheint auch auf Figuren: in der Rotunde nachts der Mond.
  const joint = new Map(rooms.map((v) => [v.room, new Map(v.lights.filter((l) => v.lights.some((o) => partnerOf(o) === l.name)).map((l) => [l.name, l] as const))] as const));
  const tint = new Color(), share = (room: string, name: string, color: Color) => { const host = joint.get(room)?.get(name); return host && sharedLight(valuesOf.get(room)!, stage.room(room).drives, host, color, tint, true) / host.intensity; };
  // Türen folgen einer Sonne mit Ständen, sonst stünden sie nach dem ersten im Dunkeln.
  const shareDoors: typeof share = (room, name, color) => { const v = valuesOf.get(room); return v && sunOf(v, { name }) ? share(room, name, color) : undefined; };
  const attached = attachLights(stage, rooms, { level, share, shareDoors, main: mainLight, baked: (room) => baked.has(room) }), { figures, doors } = attached, probes = createProbeLight();
  const leap = createLeap(events), off = events.on("transit", (e) => { for (const g of [figures, doors]) rideLight(g, e); mirrors.pause(e.phase !== "end"); });
  const levels = new Map<string, RoomLevels>(), levelsOf = (room: string, mixer?: Mixer, layers?: readonly string[]) => {
    const { group, drives, node } = stage.room(room), made = createLevels(valuesOf.get(room)!, drives, { lights: attached.rigs.get(room)!.room, ...(mixer && layers ? { mixer, layers } : {}), shown: () => group.visible, seat: (host, before, spec) => attached.seat(room, host, before, spec), move: (host, position, target) => attached.move(room, specOf.get(room)!.get(host)!, position, target), night: (level) => node("pivot:himmel")?.traverse((o) => { o.userData.night = level; }) });
    made.update(0, true);
    levels.set(room, made);
  };
  const turning = createTurning(rooms, (room) => stage.room(room), attached.aim);
  const bakes = rooms.flatMap(({ room }) => {
    const light = baked.get(room);
    if (!light) { levelsOf(room); return []; }
    const { group, world: { frame } } = stage.room(room), outline = (frame.outline ?? DEFAULT_OUTLINE).map(([x, z]) => [x * METERS_PER_UNIT, z * METERS_PER_UNIT] as const);
    group.updateWorldMatrix(true, false);
    const seat = seatLight(stage.seat(room));
    seat.sit(light.file);
    const mixer = createMixer(renderer, light.file, seat, group.matrixWorld), bake = attachBaked(stage.room(room), light.file, seat.light, light.stale);
    levelsOf(room, mixer, light.file.layers);
    mixer.update();
    releaseLight(light.file);
    return [{ mixer, bake, room: { file: light.file, mixer, group, outline } satisfies ProbeRoom }];
  });
  // Alles andere nimmt die Messpunkte: Bewegtes und Graukästen je Netz, Türen, Figuren und Gegenstände als Ganzes.
  const wandering: (() => void)[] = [], bakedRooms = bakes.map((b) => b.room), closeAir = bakedRooms.map(openAir);
  for (const r of bakedRooms) r.group.traverse((o) => { if ((o as Mesh).isMesh) probes.add(o, { rooms: [r], direct: true }); });
  if (bakedRooms.length) for (const root of attached.wanderers()) { wandering.push(switchBaked(root.object, bakedLight(), false)); probes.add(root.object, { rooms: bakedRooms, direct: root.door !== undefined, ...(root.door === undefined ? {} : { door: root.door }) }); }
  probes.update(stage.active.group);
  scene.updateMatrixWorld(true);
  const strength = new Map<string, number>();
  // Erst leer und mit Stärke 0: So stehen die Materialien schon beim ersten Übersetzen fertig da. Aufgenommen wird jeder Raum,
  // sobald seine Programme stehen (`warmed`).
  const capture = createCapture(renderer, () => pipeline.scenePass), targets = rooms.map(() => capture.empty()), mixers = new Map(bakes.map((b) => [b.room.file.room, b.mixer] as const));
  rooms.forEach((v, i) => attached.setMirror(v, targets[i]!.texture, 0));
  const flames = new Map(rooms.map(({ room }) => [room, createFlames(stage.room(room))] as const));
  const mirrors = createMirrors(rooms.map((values, i) => ({
    values, drives: stage.room(values.room).drives, gliding: () => levels.get(values.room)?.gliding() ?? false,
    shoot() {
      const { room, environment } = values, { group } = stage.room(room), { texture } = targets[i]!, known = strength.get(room) ?? 0;
      stage.pose(room);
      levels.get(room)!.update(0, true);
      mixers.get(room)?.update();
      // Ein umlaufender Strahl stünde in der Aufnahme still.
      const turned = attached.rigs.get(room)!.room.filter((l) => values.lights.some((s) => s.name === l.name && s.rotate !== undefined));
      const sides = capture.begin(scene, group.localToWorld(new Vector3(...environment.from)), targets[i]!, group.getWorldQuaternion(new Quaternion()), flames.get(room)!());
      return {
        next() {
          const lit = turned.map((l) => l.intensity);
          // Ohne die alte Spiegelung: Sonst steckte sie in der neuen, und jede weitere Aufnahme fiele heller aus.
          attached.setMirror(values, texture, 0);
          for (const l of turned) l.intensity = 0;
          // Die Aufnahme braucht ihren Raum im Bild, und nur ihn, egal wo Lio gerade steht.
          const more = showOnly(scene.children, group, () => withoutShadowCache(() => sides.next()));
          turned.forEach((l, k) => { l.intensity = lit[k]!; });
          strength.set(room, more ? known : environment.intensity);
          attached.setMirror(values, texture, strength.get(room)!);
          return more;
        },
      };
    },
  })));
  return {
    warmed: (room) => mirrors.first(room),
    update({ dt }) { for (const l of levels.values()) l.update(dt); turning.update(); figures.update(dt); doors.update(dt); probes.update(stage.active.group, dt + leap.take()); for (const { mixer } of bakes) mixer.update(); mirrors.update(stage.active.id); },
    dispose() { off(); leap.dispose(); for (const f of closeAir) f(); attached.detach(); for (const f of wandering) f(); probes.dispose(); for (const { mixer, bake } of bakes) { bake.dispose(); mixer.dispose(); } capture.dispose(); for (const t of targets) t.dispose(); },
  };
};
export default light;
