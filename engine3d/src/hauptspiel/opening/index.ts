// Eröffnung des Hauptspiels: vom Klick auf „Beginnen“ in einer einzigen Einstellung bis zu dem Bild, in dem man spielt. Sie
// läuft in Echtzeit über das Kamerapult, die Werte stehen in ride.ts. Beschreibung: docs/eroeffnung.md.
import { MathUtils, Vector3, type Object3D } from "three/webgpu";
import { PLAYER } from "@engine/core/runtime/runtime.ts";
import { calmMotion } from "../../app/motion.ts";
import type { Claim, Desk, Shot } from "../../features/director/desk.ts";
import { bindHold } from "../../input/bindHold.ts";
import { titleGate } from "../../ui/title/gate.ts";
import type { WorldContext } from "../../world/context.ts";
import { freeTree } from "../../world/freeRoom.ts";
import type { Opening } from "../../world/gameExtras.ts";
import { createRideSound } from "../sound/ride.ts";
import { CART, forecourt, ROOM } from "../forecourt/index.ts";
import { createCard } from "./card.ts";
import { CART as CART_STOP, CUTS, lookAt, valueAt } from "./ride.ts";
import { seat, type Seated } from "./seated.ts";
import { createSteer } from "./steer.ts";
import { createTread } from "./tread.ts";

const MOTHER = "cura-lana-adoptivmutter";
const FULL_ON = 1.5;

/** Fassung aus der Adresse: `eroeffnung=kurz` */
const chosen = () => (new URLSearchParams(location.search).get("eroeffnung") === "kurz" ? CUTS.kurz : CUTS.lang);

type Stage = { actors: readonly Object3D[]; seated: readonly Seated[] };

function cast(ctx: WorldContext): Stage {
  const room = ctx.stage.room(ROOM), rows = [[PLAYER, "hinten", 14], [`figur-${MOTHER}`, "vorn", 46]] as const, actors: Object3D[] = [], seated: Seated[] = [];
  for (const [who, where, reach] of rows) {
    const root = ctx.actor(who, ROOM)?.root, place = room.node(`anchor:gefaehrt-sitz-${where}`);
    if (root) actors.push(root);
    if (root && place) seated.push(seat(root, place, reach));
  }
  return { actors, seated };
}

/** Tür des Gefährts, sobald es steht */
const HATCH = new Vector3(CART_STOP.x + 0.4, 0, CART_STOP.z + 1.1);
/** Schritt zwischen Tür und Platz, den der Panzer gerade verdeckt */
function footfall(ctx: WorldContext, actor: string, share: number) {
  const body = ctx.actor(actor, ROOM)?.root;
  if (body) ctx.events.emit("footstep", { actor, foot: "l", world: HATCH.clone().lerp(body.position, share) });
}

export function createOpening(ctx: WorldContext, desk: Desk): Opening {
  const cut = chosen(), { marks } = cut, cart = ctx.stage.rooms.has(ROOM) ? ctx.stage.room(ROOM).walkers.all.get(CART) : undefined;
  if (!cart) return { update() {}, dispose() {} };
  const { actors, seated } = cast(ctx), sound = createRideSound(cut, (who, share) => footfall(ctx, who === "vita" ? PLAYER : `figur-${MOTHER}`, share)), tread = createTread(ctx.stage.room(ROOM), sound.tread), eye = new Vector3(), way = new Vector3();
  let t = 0, claim: Claim | undefined, card: ReturnType<typeof createCard> | undefined, steer: ReturnType<typeof createSteer> | undefined, letGo = () => {};

  /** Das Laufwerk läuft in der Bühne mit derselben Uhr weiter, hier wird es nur gestellt. */
  const place = (to: number) => { t = to; cart.kneel(true); cart.seek(Math.max(0, cart.arrival - marks.halt + to)); cart.apply(); };
  const dress = (riding: boolean) => { for (const a of actors) a.visible = !riding; for (const s of seated) s.root.visible = riding; };
  const light = () => { const scene = forecourt(); if (scene) { scene.open = valueAt(cut.open, t); scene.ember = MathUtils.smoothstep(t, marks.ember, marks.ember + 3); } };
  const shot = (): Shot => {
    const look = lookAt(cut, t), at = (p: readonly number[]) => new Vector3(...p);
    const position = at(look.position), target = at(look.target), free = MathUtils.smoothstep(t, marks.ride + 2, marks.ride + 4) * (1 - MathUtils.smoothstep(t, marks.end - 2, marks.end));
    position.y += tread.shake;
    steer?.turn(position, target, free * FULL_ON);
    way.subVectors(target, position).normalize();
    return { position, target, fov: look.fov, focus: eye.copy(position).addScaledVector(way, look.sharp), blur: look.blur, exposure: valueAt(cut.exposure, t), letterbox: valueAt(cut.letterbox, t) };
  };

  /** Alles auf den Stand, mit dem das Spiel beginnt. Nach einem Fehler ruft es die Engine über `dispose`, mitten in der Fahrt. */
  const finish = () => {
    if (!steer) return;
    if (t < marks.end - 0.1) sound.jump(marks.end);
    sound.leave();
    steer.dispose();
    letGo();
    card?.leave();
    steer = card = undefined;
    place(marks.end + 1);
    light();
    dress(false);
    for (const s of seated) s.root.removeFromParent();
  };

  const release = titleGate.openWith(async (title) => {
    claim = desk.claim("eroeffnung", 30, { still: true });
    card = createCard(marks);
    const done = Promise.withResolvers<void>();
    steer = createSteer(cut, { calm: calmMotion(), now: () => t, jump(to) { place(to); tread.reset(); sound.jump(to); }, done: done.resolve });
    letGo = bindHold({ owns: () => true, now: () => steer?.running(), skip: () => steer?.skip(), whole: true });
    try {
      place(steer.start);
      claim.cut(shot);
      document.body.append(card.root);
      title.clear();
      await done.promise;
    } finally {
      finish();
      claim.release(0);
    }
  });

  /** Hinter dem Titel steht schon das erste Bild, damit seine Programme vor dem Klick bereit sind. */
  return {
    update(dt) {
      if (!steer) { if (titleGate.view.phase !== "gone") { place(0); light(); dress(true); } else sound.leave(); return; }
      const passed = steer.update(dt); // stellt `t` beim Springen selbst um
      t += passed;
      light();
      dress(t < marks.alight);
      for (const s of seated) s.update(t);
      // Die Kamera selbst steht hier noch auf der Standardansicht, erst das Pult setzt sie um.
      sound.update(t, dt, lookAt(cut, t).position);
      tread.update(dt, ctx.camera.position);
      card?.update(t, steer.dark);
    },
    draw() { forecourt()?.look(); },
    dispose() { release(); finish(); sound.leave(); for (const s of seated) freeTree(s.root); },
  };
}
