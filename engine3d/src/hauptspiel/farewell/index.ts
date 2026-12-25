// Abschied auf dem Vorplatz: eine gleitende Kamera über alle Gespräche, die Box, Guttas Ankunft und der letzte Blick auf die Mutter.
// Der Inhalt steht in den JSON-Dateien des Spiels, hier steht nur, wie er aussieht. Werte: score.ts, Beschreibung: docs/eroeffnung.md.
import { Vector3 } from "three/webgpu";
import { PLAYER } from "@engine/core/runtime/runtime.ts";
import type { ActorActivity } from "@engine/core/runtime/activity.ts";
import { calmMotion } from "../../app/motion.ts";
import type { Claim, Desk, Shot } from "../../features/director/desk.ts";
import { inRoom, type SceneCamera } from "../../features/director/scene.ts";
import type { WorldContext } from "../../world/context.ts";
import type { StageRoom } from "../../world/stage.ts";
import { ROOM } from "../forecourt/index.ts";
import { heightAt } from "../forecourt/plan.ts";
import { valueAt } from "../opening/ride.ts";
import { createPartingSound } from "../sound/farewell.ts";
import { createGift, type Holder } from "./box.ts";
import { createChapter, withoutUi } from "./chapter.ts";
import { createGlide, poseOf, viewOf, type Glide } from "./glide.ts";
import { createBelt, type Belt } from "./hold.ts";
import { along, BACK, COMES, lengthOf, PARTING, SHOTS, stepAt, type Step } from "./score.ts";

export const MOTHER = "figur-cura-lana-adoptivmutter", GUTTA = "figur-cognitio-gutta-professor", LAST = "erster-schnitt", BOX = "box-der-mutter";
/** So lange (s) darf zwischen zwei Teilen nichts laufen, ohne dass die Kamera heimkehrt */
const PAUSE = 0.25;
/** In diesen Teilen tritt Gutta ganz heran */
const JOINS: ReadonlySet<string | undefined> = new Set(["gutta-kommt", "gutta-abholung"]);

/** Stellt eine Figur auf einen Weg, `ground`: Höhe des Bodens */
export function walk(ctx: WorldContext, key: string, room: string, { x, z, yaw, moving }: Step, ground = 0, snap = false) {
  ctx.actor(key, room)?.place({ position: new Vector3(x, ground, z), yaw, moving }, { snap });
}
/** Bewegung nur dann melden, wenn sie wechselt, sonst begänne sie jedes Bild von vorn */
export function createGestures(ctx: WorldContext, room: string) {
  const last = new Map<string, ActorActivity>();
  return { clear: () => last.clear(), set(key: string, now: ActorActivity) { if (last.get(key) === now) return; last.set(key, now); ctx.actor(key, room)?.setActivity(now); } };
}

function build(ctx: WorldContext, desk: Desk, room: StageRoom, belt: Belt): SceneCamera {
  const { camera, stage } = ctx, { state } = ctx.host.runtime, chapter = createChapter(), gestures = createGestures(ctx, ROOM), sound = createPartingSound(), body = (key: string) => ctx.actor(key, ROOM)!.root;
  const box = room.asset(BOX)!.root, gift = createGift(box, ctx.actor(MOTHER, ROOM)!, ctx.actor(PLAYER, ROOM)!, belt);
  let claim: Claim | undefined, glide: Glide | undefined, shown: string | undefined, time = 0, since = 0, idle = 0, far = lengthOf(COMES), here = false, first = true;

  const shot = (): Shot => {
    const { position, target, fov, blur } = poseOf(glide!.viewAt(time));
    return { position: new Vector3(...position), target: new Vector3(...target), fov, blur, focus: new Vector3(...target), letterbox: shown === LAST ? valueAt(PARTING.letterbox, since) : 0 };
  };
  const begin = () => {
    const { x, y, z } = camera.position, ahead = camera.getWorldDirection(new Vector3());
    glide = createGlide({ ...viewOf([x, y, z], [x + ahead.x * 6.8, y + ahead.y * 6.8, z + ahead.z * 6.8], camera.fov), sharp: 6.8 });
    time = 0;
    claim = desk.claim("abschied", 20);
    claim.cut(shot);
  };
  const frame = (part: string | undefined, dt: number) => {
    const drift = part === undefined ? undefined : SHOTS[part];
    if (drift) {
      idle = 0;
      if (!claim) begin();
      if (part !== shown) { shown = part; since = 0; const calm = calmMotion(); glide!.go(time, calm ? { ...drift, from: drift.to } : drift, calm ? 0 : undefined); }
    } else if (claim && (idle += dt) > PAUSE) { claim.release(calmMotion() ? 0 : BACK); claim = shown = undefined; }
  };

  const joins = (part: string | undefined) => JOINS.has(part) || state.flags.has("vorplatz.verabschiedet");
  /** Gutta kommt näher, solange die beiden reden */
  const approach = (dt: number, part: string | undefined, snap: boolean) => {
    const gutta = ctx.actor(GUTTA, ROOM);
    if (!gutta?.root.visible || part === LAST) return;
    const near = joins(part) ? 0 : COMES.near, fresh = !here;
    // Wer schnell weiterklickt, trifft ihn näher an. Dort ist er noch nicht im Bild.
    if (near === 0) far = Math.min(far, COMES.near);
    // Steht er schon da, wenn der Raum kommt, ist er längst angekommen.
    if (snap) far = near;
    const next = Math.max(near, far - COMES.speed * dt), moving = next < far;
    far = next;
    const { x, z, yaw } = along(COMES, lengthOf(COMES) - far);
    walk(ctx, GUTTA, ROOM, { x, z, yaw: far > 0 ? yaw : -Math.PI / 2, moving }, heightAt(x, z), fresh);
    gestures.set(GUTTA, moving ? "walk" : "idle");
    here = true;
  };
  const part = () => state.dialog?.dialog ?? state.cutscenes.at(-1);
  const parting = () => {
    const { vita, gutta, cura, vitaWaves, curaWaves } = PARTING, mother = body(MOTHER).position, girl = body(PLAYER).position, within = (spans: readonly (readonly [number, number])[]) => spans.some(([a, b]) => since >= a && since < b);
    const back = (to: Vector3, s: Step) => (s.moving ? s : { ...s, yaw: Math.atan2(to.x - s.x, to.z - s.z) });
    for (const [key, track, to] of [[PLAYER, vita, mother], [GUTTA, gutta, mother], [MOTHER, cura, girl]] as const) {
      const s = back(to, stepAt(track, since));
      walk(ctx, key, ROOM, s, heightAt(s.x, s.z));
      const waves = (key === PLAYER && within(vitaWaves)) || (key === MOTHER && within(curaWaves));
      if (!state.speech || key !== MOTHER) gestures.set(key, waves ? "winken" : s.moving ? "walk" : "idle");
    }
    ctx.actor(MOTHER, ROOM)?.lookAt(girl.clone().setY(girl.y + 1.4));
  };
  const holder = (): Holder => (state.inventory.has(BOX) ? "none" : state.flags.has("vorplatz.box") ? "vita" : "mother");
  box.visible = holder() !== "none"; // bis zum ersten Bild der Szene, die Türfahrt läuft davor
  const offs = [ctx.events.on("transit", ({ phase }) => { if (phase === "threshold") chapter.hide(); })];

  return {
    update(dt) {
      if (stage.active.id !== ROOM) return;
      // Der Raum kommt, auch zum zweiten Mal: Was schon geschehen ist, steht fertig da.
      const now = part(), snap = dt === 0 || first;
      first = false;
      time += dt; since += dt;
      frame(now, dt);
      approach(dt, now, snap);
      if (now === LAST) { parting(); chapter.update(since); sound.update(since, dt, camera.position); } else sound.leave();
      withoutUi(now === LAST);
      gift.update(dt, holder(), now === "box-geben", snap);
      // In der Eröffnung sitzen beide noch im Gefährt, dann schwebte die Box allein über dem Platz.
      box.visible &&= body(MOTHER).visible;
    },
    reset() { sound.leave(); claim = shown = undefined; gestures.clear(); },
    dispose() { sound.leave(); offs.forEach((off) => off()); chapter.hide(); withoutUi(false); },
  };
}

export function createFarewell(ctx: WorldContext, desk: Desk): SceneCamera {
  const belt = createBelt(ctx.actor(PLAYER)!.root);
  return inRoom(ROOM, (room) => (room.asset(BOX) && ctx.actor(MOTHER, ROOM) ? build(ctx, desk, room, belt) : undefined));
}
