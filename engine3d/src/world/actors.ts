// Akteure in der Szene: die Spielfigur einmal für alle Räume, alle anderen Figuren und Gegenstände je Raum einmal. Lage und
// Sichtbarkeit kommen aus dem Kern. Hier entstehen Bögen und Drehung (follow.ts), Blick, Griff und Schritte.
import { BoxGeometry, CylinderGeometry, Group, Vector3, type Camera, type Object3D } from "three/webgpu";
import type { EventBus } from "@engine/core/runtime/events.ts";
import { actorActivity, PLAYER } from "@engine/core/runtime/runtime.ts";
import { sceneActors } from "@engine/core/scene/actors.ts";
import type { Facing } from "@engine/core/schema/index.ts";
import type { RuntimeHost } from "../app/runtimeHost.ts";
import type { ActorPose, Actors, Entry } from "./actorTypes.ts";
import type { LoadedAsset } from "./assets.ts";
import type { FigureSpec } from "./characterRig.ts";
import { actorClip, actorState } from "./clips.ts";
import type { SceneEvents } from "./context.ts";
import { NIGHT_ON, setNightLook } from "../materials/night.ts";
import { createKnown, type Known } from "./acquaintance.ts";
import { createFigureLook } from "./figureLook.ts";
import { createFigure, type FigureModel } from "./figures.ts";
import { clampTurn, createFollow, yawTo } from "./follow.ts";
import { TARGET_PADDING, targetBody } from "./greyAsset.ts";
import { itemBox } from "./greybox.ts";
import { createGreyKit } from "./greyKit.ts";
import { restHeight } from "./greyRoom.ts";
import { stageOf, type Acquaintance, type NightLook } from "./nightLook.ts";
import type { Stage, StageRoom } from "./stage.ts";

export type { ActorPose, Actors, ActorView } from "./actorTypes.ts";

/** Ein Körper und wie gut man ihn kennt */
type Body = { id: string; model: FigureModel; who: Acquaintance | undefined; known: Known | undefined };

/** So weit vom Bildrand (0 bis 1) muss ein Gesicht liegen, damit sich die Figur wandelt */
const VIEW = 0.85;
const MAX_BODY = (50 * Math.PI) / 180;

type Deps = { host: RuntimeHost; stage: Stage; events: EventBus<SceneEvents>; assets: ReadonlyMap<string, LoadedAsset>; /** Figuren, die man spielen kann. Es beginnt die aus dem Inhalt. */ players: readonly string[]; /** Angaben aus world3d/figuren je Figur */ figures: ReadonlyMap<string, FigureSpec>; nightLook: NightLook; camera: Camera };

export function createActors({ host, stage, events, assets, players, figures, nightLook, camera }: Deps): Actors {
  const { runtime } = host, { state } = runtime;
  const root = new Group();
  stage.scene.add(root);
  const point = new Vector3(), watched = (at: Vector3) => { const { x, y, z } = point.copy(at).project(camera); return Math.abs(x) < VIEW && Math.abs(y) < VIEW && z < 1; };
  const entries: Entry[] = [], looks: Known[] = [];
  let fixed: number | undefined;
  setNightLook(nightLook.stages, nightLook.wave);
  const bodies = new Map<string, Body>(), carrier = new Group(), first = runtime.content.game!.player;
  for (const id of new Set([first, ...players])) { const b = bodyOf(PLAYER, id); b.model.root.visible = id === first; bodies.set(id, b); carrier.add(b.model.root); }
  const player = figureEntry(PLAYER, bodies.get(first)!, undefined, carrier);
  for (const room of stage.rooms.values()) {
    for (const p of room.def.characters ?? []) figureEntry(`figur-${p.character}`, bodyOf(`figur-${p.character}`, p.character), room);
    for (const p of room.def.items ?? []) itemEntry(room, p.item, [p.x, p.y]);
  }

  /** Körper samt Oberflächen und Bekanntschaft, noch ohne Platz */
  function bodyOf(key: string, id: string): Body {
    const spec = figures.get(id), asset = assets.get(id), model = createFigure(id, { asset, spec });
    // Wie gut Vita jemanden kennt, steht in den Angaben der Figur. Sich selbst kennt die Spielfigur immer.
    const who = asset && spec?.acquaintance, look = createFigureLook(model.root, stage.library("shared")), known = who && createKnown(model.root, who, nightLook, { height: spec.height, look, watched });
    if (known) looks.push(known);
    stage.prepare(model.root, "shared");
    model.onStep = (foot) => events.emit("footstep", { actor: key, foot, world: model.root.getWorldPosition(new Vector3()) });
    return { id, model, who, known };
  }

  /** `at`: was sich durch die Welt bewegt, bei der Spielfigur der Träger ihrer Körper */
  function figureEntry(key: string, body: Body, room: StageRoom | undefined, at: Object3D = body.model.root): Entry & { wear(body: Body): void } {
    const follow = createFollow();
    let { id, model, known } = body; // die Spielfigur tauscht sie in `wear`
    root.add(at);
    let bodyTarget: Vector3 | undefined, lookTarget: Vector3 | undefined, moving = false;
    const from = (v: Vector3) => yawTo(v.x - follow.position.x, v.z - follow.position.z);
    const show = () => { at.position.copy(follow.position); at.rotation.y = follow.yaw; at.updateWorldMatrix(true, false); };
    let facing = 0;
    const entry = {
      key, room: room?.id, root: at, bubble: model.bubble, eyes: model.height * 0.86,
      place(pose, { snap = false } = {}) {
        moving = pose.moving ?? false;
        facing = pose.yaw;
        if (moving || snap) bodyTarget = undefined;
        if (snap) lookTarget = undefined;
        if (follow.goTo(pose.position, pose.yaw, { snap })) { show(); model.settle(); }
      },
      setActivity(a) { entry.dress?.(); model.setActivity(a); },
      lookAt(v) { lookTarget = v?.clone(); },
      turnTo(v) { bodyTarget = v?.clone(); lookTarget = v?.clone(); },
      reach: (v: Vector3) => model.reach?.(v),
      sync: (snap: boolean) => model.sync?.(state, snap),
      wear(next: Body) {
        if (next.model === model) return;
        model.root.visible = false;
        ({ id, model, known } = next);
        model.root.visible = true;
        [entry.bubble, entry.eyes] = [model.bubble, model.height * 0.86];
        model.sync?.(state, true);
        model.setActivity(actorActivity(state, key));
        show();
        model.settle();
      },
      update(dt) {
        follow.update(dt, facing + (bodyTarget && !moving ? clampTurn(facing, from(bodyTarget), MAX_BODY) : 0));
        show();
        model.lookAt(moving ? undefined : lookTarget);
        model.update(dt, { speed: follow.speed, turnLeft: follow.turnLeft });
        known?.update(dt);
      },
    } as Entry & { wear(body: Body): void };
    entry.sync!(true);
    if (room) {
      const { who, known } = body;
      if (who && known) entry.meet = (snap) => known.set(fixed ?? stageOf(who, state), { snap });
      entry.dress = () => { const now = actorState(state); model.setClips({ idle: actorClip(room.world, id, "idle", now), talk: actorClip(room.world, id, "talk", now) }); };
      const target = targetBody(new CylinderGeometry(model.width / 2 + TARGET_PADDING, model.width / 2 + TARGET_PADDING, model.height + 0.05, 12), id);
      target.position.y = model.height / 2;
      model.root.add(target);
      entry.target = target;
    }
    entries.push(entry);
    return entry;
  }

  function itemEntry(room: StageRoom, item: string, at: [number, number]) {
    const holder = new Group(), box = itemBox(room.id, item), glb = assets.get(item);
    const size = box ? ([0, 1, 2].map((i) => box.max[i]! - box.min[i]!) as [number, number, number]) : ([0.2, 0.2, 0.2] as [number, number, number]);
    if (glb) holder.add(glb.root);
    else {
      const k = createGreyKit();
      holder.add(k.cylinder(size[0] / 2, size[1] * 0.62, [0, size[1] * 0.31, 0], "red"), k.cylinder(0.022, size[1] * 0.4, [0, size[1] * 0.8, 0], "gold"));
      holder.add(k.label(runtime.content.items.get(item)?.def.name ?? item, 0.09, [0, size[1] + 0.09, 0], { opacity: 0.85 }));
    }
    stage.prepare(holder, "shared");
    // Kleine Dinge bekommen ringsum 8 cm, sonst sind sie aus der Standardkamera schwer zu treffen.
    const body = targetBody(new BoxGeometry(size[0] + 0.16, size[1] + 0.12, size[2] + 0.16), item);
    body.position.y = size[1] / 2 + 0.02;
    holder.add(body);
    holder.position.copy(room.frame.toWorld(at, box?.min[1] ?? restHeight(room.world, at)));
    if (glb) holder.rotation.y = room.frame.yawOf("front");
    root.add(holder);
    entries.push({ key: `gegenstand-${item}`, room: room.id, root: holder, bubble: size[1], eyes: size[1] / 2, target: body, place: (p) => { holder.position.copy(p.position); }, setActivity() {}, lookAt() {}, turnTo() {}, update() {} });
  }

  const find = (key: string, room = stage.active.id as string) => (key === PLAYER ? player : entries.find((e) => e.key === key && e.room === room));
  const standing = (room: StageRoom, p: { x: number; y: number; facing: Facing }): ActorPose => ({ position: room.frame.toWorld([p.x, p.y]), yaw: room.frame.yawOf(p.facing) });

  const refresh = () => {
    player.sync?.(false);
    for (const room of stage.rooms.values()) {
      const shown = new Set(sceneActors(runtime.content, room.id, state.player, state).actors.map((a) => a.key));
      for (const e of entries) if (e.room === room.id) { const before = e.root.visible; e.root.visible = room.group.visible && shown.has(e.key); const snap = !before || !e.root.visible; e.dress?.(); e.meet?.(snap); e.sync?.(snap); }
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

  const offs = [
    runtime.events.on("actorMoved", (e) => {
      const room = stage.room(state.room), entry = find(e.actor, state.room);
      if (!entry) return;
      const pose = { ...standing(room, e), moving: e.moving };
      const [dx, dz] = [pose.position.x - entry.root.position.x, pose.position.z - entry.root.position.z];
      // Unterwegs zählt die echte Richtung, nicht eine der vier aus dem Kern. Am Ziel gilt dessen Blickrichtung.
      if (e.moving && Math.hypot(dx, dz) > 1e-5) pose.yaw = yawTo(dx, dz);
      entry.place(pose);
    }),
    runtime.events.on("actorActivityChanged", (e) => find(e.actor, state.room)?.setActivity(e.activity)),
    runtime.events.on("flagChanged", refresh),
    runtime.events.on("inventoryChanged", refresh),
    // Alle Anwesenden sehen den Sprecher an, er selbst bleibt bei seinem Blickziel.
    runtime.events.on("say", (e) => {
      const speaker = find(e.actor, state.room);
      if (speaker) for (const other of [player, ...entries.filter((x) => x.room === state.room)]) if (other !== speaker) other.lookAt(eyesOf(speaker));
    }),
    // Kommt nur bei Benutzen, Nehmen, Öffnen und Gegenständen. Ohne Figur mit Skelett passiert nichts.
    events.on("interactionStarted", ({ target }) => { const at = spotOf(target, "grip"); if (at) player.reach?.(at); }),
  ];

  return {
    view: find, refresh,
    headOf(key, room) {
      const e = find(key, room);
      return e && e.root.position.clone().add(new Vector3(0, e.bubble, 0));
    },
    headsBeside: (key) => [player, ...entries].filter((e) => e.key !== key && (e === player || (e.room === stage.active.id && e.key.startsWith("figur-"))) && e.root.visible).map((e) => e.root.position.clone().setY(e.root.position.y + e.bubble)),
    targets: () => entries.flatMap((e) => (e.target && e.room === stage.active.id && e.root.visible ? [e.target] : [])),
    reset(id, { player: withPlayer = false } = {}) {
      const room = stage.room(id);
      for (const p of room.def.characters ?? []) {
        const key = `figur-${p.character}`, here = id === state.room, e = find(key, id);
        e?.place(standing(room, (here && state.figures.get(key)) || p), { snap: true });
        e?.setActivity(here ? actorActivity(state, key) : "idle");
        e?.meet?.(true);
      }
      if (!withPlayer) return;
      player.place(standing(room, state.player), { snap: withPlayer !== "walked" });
      player.setActivity(actorActivity(state, PLAYER));
    },
    faceTarget(target) {
      const at = spotOf(target, "lookAt");
      if (at) player.turnTo(at);
      targetEntry(target)?.lookAt(eyesOf(player));
    },
    setPlayer(id) {
      const next = bodies.get(id);
      if (!next) throw new Error(`actors.player-unknown: „${id}“ kann man nicht spielen. Es gibt: ${[...bodies.keys()].join(", ")}`);
      player.wear(next);
    },
    keepPlayer() { for (const [id, { model }] of bodies) if (!model.root.visible) { model.root.removeFromParent(); bodies.delete(id); } },
    setLook(look) { NIGHT_ON.value = look === "dunkel" ? 1 : 0; for (const l of looks) l.dress(look); },
    fixStage(next) { fixed = next; for (const e of entries) e.meet?.(true); },
    update(dt) { for (const e of entries) if (e.root.visible) e.update(dt); },
    dispose() { for (const off of offs) off(); root.removeFromParent(); },
  };
}
