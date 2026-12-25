// Gutta kommt den Weg herunter, während Vita und Cura reden: erst von fern, dann bleibt er in höflichem Abstand, zuletzt tritt er heran.
// Das hängt am Spielstand und läuft auch zwischen zwei Szenen, deshalb steht es hier und nicht in szenen.json. Meter im Raum.
import { Vector3 } from "three/webgpu";
import type { ActorActivity } from "@engine/core/runtime/activity.ts";
import { inRoom, type SceneCamera } from "../../features/director/scene.ts";
import { stepAt } from "../../features/director/scenes/plays/walk.ts";
import type { ActorView } from "../../world/actorTypes.ts";
import type { WorldContext } from "../../world/context.ts";
import { yawTo } from "../../world/follow.ts";
import { ROOM } from "../forecourt/index.ts";
import { heightAt } from "../forecourt/plan.ts";

const GUTTA = "figur-cognitio-gutta-professor", LAST = "erster-schnitt", TOGETHER = "vorplatz.verabschiedet";
/** Von der Akademie bis zu seinem Platz im Spielkern. `near`: So viele Meter davor wartet er. `late`: So viel schneller geht er, wenn alles gesagt ist und er noch fehlt. `soon`: So nah trifft ihn an, wer `gutta-kommt` überspringt */
export const COMES = { points: [[10.66, -13.948], [5.05, 2.1]], speed: 1.35, near: 4.4, late: 1.6, soon: 2 } as const;
const [[X0, Z0], [X1, Z1]] = COMES.points;
export const WAY = Math.hypot(X1 - X0, Z1 - Z0);
/** In diesen Teilen tritt er ganz heran. In `gutta-kommt` erst, wenn Vita die Box eingesteckt hat: Er soll sie nicht sehen. */
const COMING = "gutta-kommt", JOINS: ReadonlySet<string | undefined> = new Set([COMING, "gutta-abholung"]), BOX = "box-der-mutter";

/** `far`: Meter bis zu seinem Platz */
export const placeOf = (far: number) => stepAt({ points: COMES.points.map(([x, z]): [number, number] => [x, z]), speed: 1, go: [[0, WAY]] }, WAY - far).at;

type Stand = { part: string | undefined; together: boolean; /** Vita hat die Box eingesteckt. */ hidden: boolean };
/** So nah (m) soll er jetzt sein. */
const nearOf = ({ part, together, hidden }: Stand) => (together || (hidden && JOINS.has(part)) ? 0 : COMES.near);
/** Wie weit es nach `dt` Sekunden noch ist. Wer schnell weiterklickt, trifft ihn näher an: Dort ist er noch nicht im Bild. In den Teilen danach fehlt ihm sonst nur etwas, wenn jemand `gutta-kommt` übersprang. */
function closer(far: number, dt: number, stand: Stand): number {
  const near = nearOf(stand), from = near > 0 ? far : Math.min(far, stand.part === COMING ? COMES.near : COMES.soon);
  return Math.max(near, from - COMES.speed * (stand.together ? COMES.late : 1) * dt);
}

export const createComes = (ctx: WorldContext): SceneCamera => inRoom(ROOM, () => {
  const { stage } = ctx, { state } = ctx.host.runtime;
  let far = WAY, first = true, placed = false, shown: ActorActivity | undefined;
  const move = (gutta: ActorView, stand: Stand, dt: number, snap: boolean) => {
    // Steht er schon da, wenn der Raum kommt, ist er längst angekommen.
    const next = snap ? nearOf(stand) : closer(far, dt, stand), moving = !snap && next < far, now = moving ? "walk" : "idle";
    // Trifft man ihn näher an, steht er gleich dort. Sonst liefe er neben dem Bild her und käme rennend herein.
    const nearer = moving && far - next > 0.5;
    far = next;
    const [x, z] = placeOf(far);
    gutta.place({ position: new Vector3(x, heightAt(x, z), z), yaw: far > 0 ? yawTo(X1 - X0, Z1 - Z0) : -Math.PI / 2, moving }, { snap: !placed || nearer });
    placed = true;
    // Nur melden, wenn sie wechselt, sonst begänne die Bewegung jedes Bild von vorn.
    if (shown !== now) gutta.setActivity((shown = now));
  };
  return {
    update(dt) {
      if (stage.active.id !== ROOM) return;
      const snap = dt === 0 || first, part = state.dialog?.dialog ?? state.cutscenes.at(-1), gutta = ctx.actor(GUTTA, ROOM);
      first = false;
      // Im letzten Blick führt ihn die Szene.
      if (gutta?.root.visible && part !== LAST) move(gutta, { part, together: state.flags.has(TOGETHER), hidden: state.inventory.has(BOX) }, dt, snap);
    },
    reset() { shown = undefined; },
    dispose() {},
  };
});
