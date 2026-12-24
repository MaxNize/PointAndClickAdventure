// Akteure in der Szene: Lio einmal für alle Räume, alle anderen Figuren und Gegenstände je Raum einmal. Lage und
// Sichtbarkeit kommen aus dem Kern. Hier entstehen Bögen und Drehung (follow.ts), Blick, Griff und Schritte.
import { BoxGeometry, CylinderGeometry, Group, Vector3, type Camera, type Object3D } from "three/webgpu";
import type { ActorActivity } from "@engine/core/runtime/activity.ts";
import type { EventBus } from "@engine/core/runtime/events.ts";
import { actorActivity, PLAYER } from "@engine/core/runtime/runtime.ts";
import { sceneActors } from "@engine/core/scene/actors.ts";
import type { Facing } from "@engine/core/schema/index.ts";
import type { RuntimeHost } from "../app/runtimeHost.ts";
import type { LoadedAsset } from "./assets.ts";
import type { FigureSpec } from "./characterRig.ts";
import { actorClip, actorState } from "./clips.ts";
import type { SceneEvents } from "./context.ts";
import { NIGHT_ON, setNightLook } from "../materials/night.ts";
import { createKnown, type Known } from "./acquaintance.ts";
import { createFigureLook, type Look } from "./figureLook.ts";
import { createFigure } from "./figures.ts";
import { clampTurn, createFollow, yawTo } from "./follow.ts";
import { TARGET_PADDING, targetBody } from "./greyAsset.ts";
import { itemBox } from "./greybox.ts";
import { createGreyKit } from "./greyKit.ts";
import { stageOf, type NightLook } from "./nightLook.ts";
import type { Stage, StageRoom } from "./stage.ts";

/** Lage in der Welt. `yaw`: Drehung um y, 0 blickt nach +Z. */
export type ActorPose = { position: Vector3; yaw: number; moving?: boolean };

export type ActorView = {
  /** wie im Kern: `player`, `figur-kolben`, `gegenstand-oelkanne` */
  key: string;
  root: Object3D;
  /** Neuer Ort laut Kern. Die Figur läuft und dreht weich hinterher, `snap` setzt sie sofort hin. */
  place(pose: ActorPose, options?: { snap?: boolean }): void;
  setActivity(a: ActorActivity): void;
  /** Blickziel in der Welt. Der Kopf folgt bis 70°. Ohne Angabe schaut die Figur geradeaus. Beim Gehen ruht der Blick. */
  lookAt(v?: Vector3): void;
};

type Entry = ActorView & {
  room: string | undefined;
  /** Höhe der Sprechblase und der Augen über dem Boden */
  bubble: number; eyes: number;
  target?: Object3D;
  /** Zusatzdrehung des Körpers zum Ziel einer Aktion, höchstens 50° */
  turnTo(v?: Vector3): void;
  reach?(v: Vector3): void;
  /** Clips dieses Raums nach dem Spielstand neu wählen */
  dress?(): void;
  /** Stufe der Bekanntschaft nach dem Spielstand. Der Wandel läuft nur, wenn man die Figur sieht. */
  meet?(snap: boolean): void;
  /** Was die Figur sonst nach dem Spielstand zeigt, z. B. das Aufleuchten ihres Tranks */
  sync?(snap: boolean): void;
  update(dt: number): void;
};

export type Actors = {
  /** Ohne `room` im aktiven Raum. Lio gibt es nur einmal. */
  view(key: string, room?: string): ActorView | undefined;
  /** Punkt über dem Kopf, für die Sprechblase */
  headOf(key: string, room?: string): Vector3 | undefined;
  /** Klickkörper der sichtbaren Figuren und Gegenstände im aktiven Raum, ohne Lio */
  targets(): Object3D[];
  /** Sichtbarkeit nach dem Spielstand, in allen Räumen */
  refresh(): void;
  /** Stellt alle Figuren eines Raums an ihre Platzierung, Lio nur mit `player`. Mit `"walked"` läuft er sein letztes Stück selbst aus. */
  reset(room: string, options?: { player?: boolean | "walked" }): void;
  /** Lio wendet sich dem Ziel einer Aktion zu. */
  faceTarget(target: string): void;
  /** Dunkel mit Stufen der Bekanntschaft oder farbig (nur Vita, die anderen als Scherenschnitt). Wirkt sofort. */
  setLook(look: Look): void;
  /** Hält alle außer der Spielfigur auf einer Stufe, `undefined` gibt sie wieder dem Spielstand. Für Bilder. */
  fixStage(stage: number | undefined): void;
  update(dtSec: number): void;
  dispose(): void;
};

/** So weit vom Bildrand (0 bis 1) muss ein Gesicht liegen, damit sich die Figur wandelt */
const VIEW = 0.85;
const MAX_BODY = (50 * Math.PI) / 180;

type Deps = { host: RuntimeHost; stage: Stage; events: EventBus<SceneEvents>; assets: ReadonlyMap<string, LoadedAsset>; /** Angaben aus world3d/figuren je Figur */ figures: ReadonlyMap<string, FigureSpec>; nightLook: NightLook; camera: Camera };

export function createActors({ host, stage, events, assets, figures, nightLook, camera }: Deps): Actors {
  const { runtime } = host, { content, state } = runtime;
  const root = new Group();
  stage.scene.add(root);
  const point = new Vector3(), watched = (at: Vector3) => { const { x, y, z } = point.copy(at).project(camera); return Math.abs(x) < VIEW && Math.abs(y) < VIEW && z < 1; };
  const entries: Entry[] = [], looks: Known[] = [];
  let fixed: number | undefined;
  setNightLook(nightLook.stages, nightLook.wave);
  const player = figureEntry(PLAYER, content.game!.player, undefined);
  for (const room of stage.rooms.values()) {
    for (const p of room.def.characters ?? []) figureEntry(`figur-${p.character}`, p.character, room);
    for (const p of room.def.items ?? []) itemEntry(room, p.item, [p.x, p.y]);
  }

  function figureEntry(key: string, id: string, room: StageRoom | undefined): Entry {
    const spec = figures.get(id), asset = assets.get(id), model = createFigure(id, { asset, spec }), follow = createFollow();
    // Wie gut Vita jemanden kennt, steht in den Angaben der Figur. Sich selbst kennt die Spielfigur immer.
    const who = asset && spec?.acquaintance, look = createFigureLook(model.root, stage.library("shared")), known = who && createKnown(model.root, who, nightLook, { height: spec.height, look, watched });
    if (known) looks.push(known);
    stage.prepare(model.root, "shared");
    root.add(model.root);
    let bodyTarget: Vector3 | undefined, lookTarget: Vector3 | undefined, moving = false;
    const from = (v: Vector3) => yawTo(v.x - follow.position.x, v.z - follow.position.z);
    const show = () => { model.root.position.copy(follow.position); model.root.rotation.y = follow.yaw; };
    let facing = 0;
    model.onStep = (foot) => events.emit("footstep", { actor: key, foot, world: model.root.position.clone() });
    const entry: Entry = {
      key, room: room?.id, root: model.root, bubble: model.bubble, eyes: model.height * 0.86,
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
      reach: (v) => model.reach?.(v),
      sync: (snap) => model.sync?.(state, snap),
      update(dt) {
        follow.update(dt, facing + (bodyTarget && !moving ? clampTurn(facing, from(bodyTarget), MAX_BODY) : 0));
        show();
        model.lookAt(moving ? undefined : lookTarget);
        model.update(dt, { speed: follow.speed, turnLeft: follow.turnLeft });
        known?.update(dt);
      },
    };
    entry.sync!(true);
    if (room) {
      if (known) entry.meet = (snap) => known.set(fixed ?? stageOf(who, state), { snap });
      entry.dress = () => { const now = actorState(state); model.setClips({ idle: actorClip(room.world, id, "idle", now), talk: actorClip(room.world, id, "talk", now) }); };
      const body = targetBody(new CylinderGeometry(model.width / 2 + TARGET_PADDING, model.width / 2 + TARGET_PADDING, model.height + 0.05, 12), id);
      body.position.y = model.height / 2;
      model.root.add(body);
      entry.target = body;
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
      holder.add(k.label(content.items.get(item)?.def.name ?? item, 0.09, [0, size[1] + 0.09, 0], { opacity: 0.85 }));
    }
    stage.prepare(holder, "shared");
    // Kleine Dinge bekommen ringsum 8 cm, sonst sind sie aus der Standardkamera schwer zu treffen.
    const body = targetBody(new BoxGeometry(size[0] + 0.16, size[1] + 0.12, size[2] + 0.16), item);
    body.position.y = size[1] / 2 + 0.02;
    holder.add(body);
    // Steht er auf einem Möbel (Siegel auf dem Podest), nennt der Grundriss die Höhe.
    holder.position.copy(room.frame.toWorld(at, box?.min[1]));
    if (glb) holder.rotation.y = room.frame.yawOf("front");
    root.add(holder);
    entries.push({ key: `gegenstand-${item}`, room: room.id, root: holder, bubble: size[1], eyes: size[1] / 2, target: body, place: (p) => { holder.position.copy(p.position); }, setActivity() {}, lookAt() {}, turnTo() {}, update() {} });
  }

  const find = (key: string, room = stage.active.id as string) => (key === PLAYER ? player : entries.find((e) => e.key === key && e.room === room));
  const standing = (room: StageRoom, p: { x: number; y: number; facing: Facing }): ActorPose => ({ position: room.frame.toWorld([p.x, p.y]), yaw: room.frame.yawOf(p.facing) });

  const refresh = () => {
    player.sync?.(false);
    for (const room of stage.rooms.values()) {
      const shown = new Set(sceneActors(content, room.id, state.player, state).actors.map((a) => a.key));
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
    setLook(look) { NIGHT_ON.value = look === "dunkel" ? 1 : 0; for (const l of looks) l.dress(look); },
    fixStage(next) { fixed = next; for (const e of entries) e.meet?.(true); },
    update(dt) { for (const e of entries) if (e.root.visible) e.update(dt); },
    dispose() { for (const off of offs) off(); root.removeFromParent(); },
  };
}
