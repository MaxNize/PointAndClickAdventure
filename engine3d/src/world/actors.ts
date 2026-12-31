// Akteure in der Szene: die Spielfigur einmal für alle Räume, alle anderen Figuren und Gegenstände je Raum einmal. Sie kommen und gehen mit ihm
// (`enter`, `leave`). Lage und Sichtbarkeit kommen aus dem Kern. Hier entstehen Bögen und Drehung (follow.ts), Blick, Griff und Schritte.
import { Group, Vector3, type Camera, type Object3D } from "three/webgpu";
import type { EventBus } from "@engine/core/runtime/events.ts";
import { actorActivity, PLAYER } from "@engine/core/runtime/runtime.ts";
import { sceneActors } from "@engine/core/scene/actors.ts";
import { castOf, homeOf as placeOf } from "@engine/core/scene/placement.ts";
import type { Facing } from "@engine/core/schema/index.ts";
import type { RuntimeHost } from "../app/runtimeHost.ts";
import { createItemEntry } from "./actorItem.ts";
import { createActorRest, stanceOf } from "./actorRest.ts";
import type { ActorPose, Actors, Body, Entry } from "./actorTypes.ts";
import type { LoadedAsset } from "./assets.ts";
import type { FigureSpec } from "./characterRig.ts";
import { actorClip, actorState } from "./clips.ts";
import type { SceneEvents } from "./context.ts"; import { createActorDissolves, freezable } from "./dissolveActor.ts";
import { NIGHT_ON, setNightLook } from "../materials/night.ts";
import { createKnown, type Known } from "./acquaintance.ts";
import { createFigureLook, type Look } from "./figureLook.ts";
import { createFigure } from "./figures.ts"; import { createFigureShade } from "./figureShade.ts"; import { createFigureSnow, snowsOnFigures, snowyFigures } from "./figureSnow.ts";
import { APART, clampTurn, createFollow, yawTo } from "./follow.ts";
import { freeTree, holdGeometry } from "./freeRoom.ts";
import { glintOf, soulOf, stageOf, type NightLook } from "./nightLook.ts";
import { createSeat } from "./seat.ts"; import { createSpeakerGaze } from "./speakerGaze.ts";
import { finish, undoing } from "./steps.ts";
import { createShadowBody } from "./shadowBody.ts"; import type { RoomPlan, Stage } from "./stage.ts";

export type { ActorPose, Actors, ActorView } from "./actorTypes.ts";

/** So weit vom Bildrand (0 bis 1) muss ein Gesicht liegen, damit sich die Figur wandelt */
const VIEW = 0.85;
const MAX_BODY = (50 * Math.PI) / 180;

type Deps = { host: RuntimeHost; stage: Stage; events: EventBus<SceneEvents>; /** GLB der Spielfiguren und der Räume, die schon stehen */ assets: ReadonlyMap<string, LoadedAsset>; /** Figuren, die man spielen kann. Es beginnt die aus dem Inhalt. */ players: readonly string[]; /** Angaben aus world3d/figuren je Figur */ figures: ReadonlyMap<string, FigureSpec>; nightLook: NightLook; camera: Camera };

export function createActors({ host, stage, events, assets, players, figures, nightLook, camera }: Deps): Actors {
  const { runtime } = host, { state } = runtime, root = new Group(), casts = new Group();
  stage.scene.add(root.add(casts));
  const point = new Vector3(), watched = (at: Vector3) => { const { x, y, z } = point.copy(at).project(camera); return Math.abs(x) < VIEW && Math.abs(y) < VIEW && z < 1; };
  const entries: Entry[] = [], looks = new Set<Known>();
  let fixed: number | undefined, dressed: Look | undefined;
  setNightLook(nightLook.stages, nightLook.wave);
  const bodies = new Map<string, Body>(), carrier = new Group(), first = runtime.content.game!.player, snowy = snowyFigures(stage.worlds, runtime.content, [first, ...players]);
  for (const id of new Set([first, ...players])) { const b = bodyOf(PLAYER, id, assets); if (b.snow) finish(b.snow.lay()); b.model.root.visible = id === first; bodies.set(id, b); carrier.add(b.model.root); }
  const player = figureEntry(PLAYER, bodies.get(first)!, undefined, carrier);

  /** Körper samt Oberflächen und Bekanntschaft, noch ohne Platz */
  function bodyOf(key: string, id: string, assets: ReadonlyMap<string, LoadedAsset>): Body {
    const spec = figures.get(id), asset = assets.get(id), model = createFigure(id, { asset, spec });
    // Wie gut Vita jemanden kennt, steht in den Angaben der Figur. Sich selbst kennt die Spielfigur immer.
    const who = asset && spec?.acquaintance, look = createFigureLook(model.root, stage.library("shared")), known = who && createKnown(model.root, who, nightLook, { height: spec.height, look, textColor: runtime.content.characters.get(id)?.def.textColor, watched });
    if (known) looks.add(known);
    stage.prepare(model.root, "shared"); const cast = createShadowBody(model.root, casts);
    model.onStep = (foot) => events.emit("footstep", { actor: key, foot, world: model.root.getWorldPosition(new Vector3()) });
    model.onPlant = (foot, at, yaw) => events.emit("footPlanted", { actor: key, foot, at, yaw });
    return { id, model, who, known, cast, snow: snowy.has(id) ? createFigureSnow(model.root, stage.library("shared")) : undefined, shade: createFigureShade(model.root, stage.library("shared")), held: [model.root, ...(cast?.meshes ?? [])].flatMap(holdGeometry) };
  }

  /** `at`: was sich durch die Welt bewegt, bei der Spielfigur der Träger ihrer Körper */
  function figureEntry(key: string, body: Body, room: RoomPlan | undefined, at: Object3D = body.model.root): Entry & { wear(body: Body): void } {
    const follow = createFollow();
    let { id, model, known, snow, shade } = body; // die Spielfigur tauscht sie in `wear`
    root.add(at); if (room) at.visible = false; // Bis der ganze Raum steht (`refresh`): Dazwischen laufen Bilder, und sie stünde am Nullpunkt der Welt.
    let bodyTarget: Vector3 | undefined, lookTarget: Vector3 | undefined, moving = false, backwards = false, led = false, whole = false, facing = 0;
    const from = (v: Vector3) => yawTo(v.x - follow.position.x, v.z - follow.position.z);
    const show = () => { at.position.copy(follow.position); at.rotation.y = follow.yaw; at.updateWorldMatrix(true, false); };
    const rest = room && createActorRest(room, id, state, model, known), stance = stanceOf(rest), seat = room && createSeat(room.def, id, state, (snap) => { const to = entry.home!(); if (!moving) entry.place(to, { snap: snap || to.position.distanceTo(follow.position) > APART }); }); // Nach `walkTo` hängt der Körper noch hinter dem Kern und läuft weich aus.
    const entry = {
      key, room: room?.id, root: at, held: body.held, known: body.known, cast: body.cast, get lag() { return model.lag; }, get bubble() { return model.bubble - (model.drop ?? 0); }, get eyes() { return model.height * 0.86 - (model.drop ?? 0); },
      place(pose, { snap = false, leads = false } = {}) {
        led = leads; ({ moving = false, backwards = false } = pose);
        const now = stance(pose, { led, snap, from: follow.position, look: lookTarget });
        ({ yaw: facing, look: lookTarget } = now);
        if (moving || now.snap || whole) bodyTarget = undefined;
        if (follow.goTo(pose.position, facing, { snap: now.snap, backwards })) { show(); model.settle(); }
      },
      setActivity(a) { if (!entry.frozen) entry.dress?.(); model.setActivity(a); },
      reseat(snap) { if (entry.frozen) return; seat?.look(); seat?.settle(!led, snap); if (!led && rest?.stale()) entry.place(entry.home!(), { snap }); },
      home: () => (room ? homeOf(room, id) : standing(stage.plan(state.room), state.player)),
      lookAt(v) { lookTarget = v?.clone(); }, get look() { return lookTarget; },
      turnTo(v, all = false) { bodyTarget = v?.clone(); lookTarget = v?.clone(); whole = all; },
      reach: (v: Vector3) => model.reach?.(v), clipAt: (clip) => model.clipAt?.(clip), get backwards() { return model.backwards ?? false; }, get led() { return led; }, get snow() { return snow; }, get shade() { return shade; },
      sync: (snap: boolean) => model.sync?.(state, snap),
      wear(next: Body) {
        if (next.model === model) return;
        model.root.visible = false;
        ({ id, model, known, snow, shade } = next);
        model.root.visible = true;
        model.sync?.(state, true);
        model.setActivity(actorActivity(state, key));
        show();
        model.settle();
      },
      update(dt) {
        if (!entry.frozen) seat?.settle(!led); led = false; follow.update(dt, facing + (bodyTarget && !moving ? clampTurn(facing, from(bodyTarget), whole ? Math.PI : MAX_BODY) : 0));
        show();
        model.lookAt(moving ? undefined : lookTarget); model.update(dt, { speed: backwards ? 0 : follow.speed, turnLeft: follow.turnLeft }); // Rückwärts gilt ihr Clip für „steht“, auch wenn ein langes Bild sie kurz schneller macht.
        known?.update(dt);
      },
    } as Entry & { wear(body: Body): void };
    entry.sync!(true);
    if (room) {
      const { who, known } = body;
      if (who && known) entry.meet = (snap) => { known.tint(soulOf(who, state), { snap, glint: glintOf(who, state) }); known.set(fixed ?? stageOf(who, state), { snap }); };
      entry.dress = () => { const now = actorState(state, stage.marks.names); model.setClips({ idle: actorClip(room.world, id, "idle", now), talk: actorClip(room.world, id, "talk", now) }); };
      entry.target = rest!.target;
    }
    entries.push(freezable(entry));
    return entry;
  }

  const find = (key: string, room = stage.active.id as string) => (key === PLAYER ? player : entries.find((e) => e.key === key && e.room === room));
  const standing = (room: RoomPlan, p: { x: number; y: number; facing: Facing }): ActorPose => ({ position: room.frame.toWorld([p.x, p.y]), yaw: room.frame.yawOf(p.facing) });
  const dissolving = createActorDissolves(stage, () => refresh()), update = (e: Entry, snap: boolean) => { e.reseat?.(snap); e.dress?.(); e.meet?.(snap); e.sync?.(snap); };
  const refresh = () => {
    player.sync?.(false); dissolving.settle();
    for (const room of stage.rooms.values()) {
      const shown = new Set(sceneActors(runtime.content, room.id, state.player, state).actors.map((a) => a.key));
      for (const e of entries) if (e.room === room.id) { const before = e.root.visible; e.root.visible = dissolving.keep(e, shown.has(e.key), state); if (!e.frozen) update(e, !before || !e.root.visible); }
    }
  };

  /** Punkt, den man an einem Akteur ansieht: das Gesicht, bei Gegenständen die Mitte */
  const eyesOf = (e: Entry) => e.root.position.clone().setY(e.root.position.y + e.eyes);
  /** Knoten eines Hotspots, sonst Figur oder Gegenstand. `use`: `grip` zum Zugreifen, `lookAt` zum Ansehen. */
  const spotOf = (target: string, use: "grip" | "lookAt"): Vector3 | undefined => {
    const room = stage.active, hotspot = room.world.hotspots[target];
    if (hotspot) return ((hotspot[use] && room.node(hotspot[use])) || (hotspot.lookAt && room.node(hotspot.lookAt)) || room.node(hotspot.node))?.getWorldPosition(new Vector3());
    const e = targetEntry(target);
    // Einer Figur gibt man etwas in die Hand, also auf Höhe der Brust.
    return e && (use === "grip" && e.reach ? e.root.position.clone().setY(e.root.position.y + e.eyes * 0.7) : eyesOf(e));
  };
  const targetEntry = (target: string) => entries.find((e) => e.target?.userData.target === target && e.room === stage.active.id);

  const gaze = createSpeakerGaze({ runtime, find: (key) => find(key, state.room), present: () => [player, ...entries.filter((e) => e.room === state.room)], eyesOf });
  const offs = [
    runtime.events.on("actorMoved", (e) => {
      const room = stage.plan(state.room), entry = find(e.actor, state.room);
      if (!entry || entry.led) return; // Eine Szene führt sie gerade.
      const pose = { ...standing(room, e), moving: e.moving };
      const [dx, dz] = [pose.position.x - entry.root.position.x, pose.position.z - entry.root.position.z];
      // Unterwegs zählt die echte Richtung, nicht eine der vier aus dem Kern. Am Ziel gilt dessen Blickrichtung.
      if (e.moving && Math.hypot(dx, dz) > 1e-5) pose.yaw = yawTo(dx, dz);
      entry.place(pose);
    }),
    runtime.events.on("actorActivityChanged", (e) => find(e.actor, state.room)?.setActivity(e.activity)),
    runtime.events.on("flagChanged", refresh),
    runtime.events.on("inventoryChanged", refresh),
    gaze.dispose,
    // Kommt nur bei Benutzen, Nehmen, Öffnen und Gegenständen. Ohne Figur mit Skelett passiert nichts.
    events.on("interactionStarted", ({ target }) => { const at = spotOf(target, "grip"); if (at) player.reach?.(at); }),
  ];

  const homeOf = (room: RoomPlan, id: string) => standing(room, (room.id === state.room && state.figures.get(`figur-${id}`)) || placeOf(room.def, id, state)!);
  const settle = (e: Entry) => {
    e.place(e.home!(), { snap: true });
    e.setActivity(e.room === state.room ? actorActivity(state, e.key) : "idle");
    e.meet?.(true);
  };
  const reset: Actors["reset"] = (id, { player: withPlayer = false } = {}) => {
    const room = stage.plan(id);
    for (const e of entries) if (e.room === id && e.home) settle(e);
    if (!withPlayer) return;
    player.place(standing(room, state.player), { snap: withPlayer !== "walked" });
    player.setActivity(actorActivity(state, PLAYER));
  };
  /** Farbig oder dunkel stellt auch Regler, die alle Figuren teilen. Deshalb immer für alle. */
  const dressAll = () => { if (dressed) for (const l of looks) l.dress(dressed); };
  const drop = ({ root, held, known, lag, cast }: Pick<Entry, "root" | "held" | "known" | "lag" | "cast">) => { if (known) looks.delete(known); cast?.free(); lag?.dispose(); stage.seat("shared").forget(root); freeTree(root, held); };
  const leave: Actors["leave"] = (id) => { dissolving.leave(id); for (const e of entries.filter((x) => x.room === id)) { entries.splice(entries.indexOf(e), 1); drop(e); } };
  /** Ein Körper samt Schneeflächen, noch vor der Szene: Dort übersetzte ein anderer Raum ihn sonst halb fertig mit. */
  const arriving = function* (who: string, from: ReadonlyMap<string, LoadedAsset>, snows: boolean, shaded: boolean): Generator<string, Body> {
    const body = bodyOf(`figur-${who}`, who, from), { snow, model: { root, lag }, held, known, cast } = body;
    if (snow) { yield* undoing(snow.lay(), () => drop({ root, lag, held, known, cast })); if (snows) snow.prepare(true); } if (shaded) body.shade.prepare();
    return body;
  };
  const stand: Actors["entering"] = function* (id, from) {
    const room = stage.plan(id), { items = [] } = room.def, snows = snowsOnFigures(room.world), shaded = new Set(Object.values(room.world.shades).map((s) => s.actor));
    if (snows) for (const { snow } of bodies.values()) { snow?.prepare(false); yield "Schnee"; } // die Spielfigur, falls sie hierher kommt
    if (shaded.has(PLAYER)) for (const { shade } of bodies.values()) { shade.prepare(); yield "Schatten"; } for (const who of castOf(room.def)) { figureEntry(`figur-${who}`, yield* arriving(who, from, snows, shaded.has(who)), room); yield `Figur ${who}`; } // ein Körper, auch bei mehreren Plätzen
    for (const p of items) { const e = createItemEntry(stage, room, p, { asset: from.get(p.item), name: runtime.content.items.get(p.item)?.def.name }); e.root.visible = false; root.add(e.root); entries.push(e); yield `Gegenstand ${p.item}`; }
    yield* dissolving.entering(id, entries, bodies.values()); dressAll(); reset(id); refresh();
  };
  const entering: Actors["entering"] = (id, from) => {
    if (entries.some((e) => e.room === id)) throw new Error(`actors.room-twice: Figuren und Gegenstände von „${id}“ stehen schon`);
    return undoing(stand(id, from), () => leave(id));
  };
  const enter: Actors["enter"] = (id, from) => finish(entering(id, from));
  for (const id of stage.rooms.keys()) enter(id, assets);

  return {
    view: find, textColorOf: (key) => find(key)?.known?.text, refresh, reset, enter, entering, leave,
    headOf(key, room) {
      const e = find(key, room);
      return e && e.root.position.clone().add(new Vector3(0, e.bubble, 0));
    },
    lagging: () => entries.flatMap((e) => (e.lag && e.root.visible ? [e.lag] : [])), targets: () => entries.flatMap((e) => (e.target && e.room === stage.active.id && e.root.visible && !e.frozen ? [e.target] : [])),
    faceTarget(target, afar) {
      const at = spotOf(target, "lookAt");
      if (at) player.turnTo(at, afar);
      if (afar) gaze.ignore(); else targetEntry(target)?.lookAt(eyesOf(player));
    },
    setPlayer(id) {
      const next = bodies.get(id);
      if (!next) throw new Error(`actors.player-unknown: „${id}“ kann man nicht spielen. Es gibt: ${[...bodies.keys()].join(", ")}`);
      player.wear(next);
    },
    keepPlayer() { for (const [id, { model, cast }] of bodies) if (!model.root.visible) { model.root.removeFromParent(); cast?.free(); bodies.delete(id); } },
    setLook(look) { NIGHT_ON.value = look === "dunkel" ? 1 : 0; dressed = look; dressAll(); },
    fixStage(next) { fixed = next; for (const e of entries) e.meet?.(true); },
    update(dt) { gaze.update(); for (const e of entries) if (e.root.visible) e.update(dt); },
    dispose() { for (const off of offs) off(); root.removeFromParent(); },
  };
}
