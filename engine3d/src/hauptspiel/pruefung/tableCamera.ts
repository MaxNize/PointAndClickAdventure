// Prüfungssaal: Entsteht ein Trank zum ersten Mal, fährt die Kamera nach dem Zuklappen des Rezeptbuchs ruhig an den Tisch, sieht zu, wie
// sich seine Flasche füllt, und kehrt zurück (FA-G-01). Das Bild steht in cameras.json, `flaschen`, die Dauer kommt aus den Antrieben des
// Raums. Der Kern nimmt weiter Befehle an, und jeder schickt die Kamera nach Hause.
import { PLAYER } from "@engine/core/runtime/runtime.ts";
import { APART, BOOK, BREATH } from "../../app/afterBook.ts";
import { calmMotion } from "../../app/motion.ts";
import type { Desk, Shot } from "../../features/director/desk.ts";
import { inRoom, type SceneCamera, type SceneContext } from "../../features/director/scene.ts";
import { backWay } from "../../features/director/scenes/back.ts";
import { calmOf, isCalm } from "../../features/director/scenes/calm.ts";
import { createGlide, poseOf, viewOf, type View } from "../../features/director/scenes/glide.ts";
import { toWorld, viewIn } from "../../features/director/scenes/sceneRide.ts";
import { METERS_PER_UNIT } from "../../world/roomFrame.ts";
import type { Room3D } from "../../world/schema.ts";

export const ROOM = "pruefungssaal", VIEW = "flaschen";
/** Hinfahrt (s) */
export const NEAR_SEC = 2.6;
/** So lange bleibt das Bild, wenn der Spiegel oben steht (s): Der Inhalt klärt sich und leuchtet auf. */
const GLOWS = 0.55;
/** So weit (m) neben der Linie von der Kamera zur Flasche muss Vita stehen, sonst verdeckt sie sie. Darüber, ab `HEAD` m Höhe, sieht die Kamera hinweg. */
const BESIDE = 0.45, HEAD = 1.8;

/** Was sich beim Herstellen füllt, mit der Dauer, bis der Spiegel oben steht (s): jedes Signal an genau einem Gegenstand, das eine Flüssigkeit steigen lässt */
export function bottlesOf({ signals }: Pick<Room3D, "signals">): ReadonlyMap<string, number> {
  const all = new Map<string, number>();
  for (const { when, drives } of Object.values(signals)) {
    if ("hasItem" in when) for (const d of drives) if (d.do === "liquid" && d.fill !== undefined) all.set(when.hasItem, d.ms / 1000);
  }
  return all;
}

/** Wann (s nach dem Zuklappen) alle Flaschen voll sind und leuchten. Sie beginnen nacheinander (app/afterBook.ts). */
export const leaveAt = (fills: readonly number[]) => Math.max(...fills.map((sec, i) => BREATH + APART * i + sec + GLOWS));

type V3 = View["position"];
/** Steht jemand bei `body` (Meter im Raum) zwischen Kamera und `goal`? */
export function hides(eye: V3, goal: V3, body: V3): boolean {
  const [x, z] = [goal[0] - eye[0], goal[2] - eye[2]], long = x * x + z * z, k = ((body[0] - eye[0]) * x + (body[2] - eye[2]) * z) / long;
  if (k <= 0 || k >= 1) return false;
  return Math.hypot(eye[0] + k * x - body[0], eye[2] + k * z - body[2]) < BESIDE && eye[1] + k * (goal[1] - eye[1]) < body[1] + HEAD;
}

export const createTableCamera = (ctx: SceneContext, desk: Desk, calm: () => boolean = calmMotion): SceneCamera => inRoom(ROOM, (place) => {
  const { host, actor } = ctx, { runtime } = host, { state } = runtime, bottles = bottlesOf(place.world), camera = place.world.cameras[VIEW]!;
  const table = viewOf(camera.position, camera.target, camera.fov);
  let made: string[] = [], ride: { leave: number; /** Zurück zur Folgekamera */ home(): void } | undefined, clock = 0;
  const stop = () => { const last = ride; ride = undefined; last?.home(); };
  const offs = [
    // Danach liegt er im Inventar, eine zweite Portion ändert am Tisch nichts mehr.
    runtime.events.on("crafted", ({ item }) => { if (state.room === ROOM && bottles.has(item) && state.inventory.get(item) === 1) made.push(item); }),
    runtime.events.on("roomEntered", () => { made = []; }),
    host.onCommand(({ type }) => { if (type !== "save") stop(); }),
  ];

  /** Steht Vita genau vor den Flaschen, tritt sie an ihren Platz am Tisch, an den sie auch zum Ansehen geht. */
  const stepAside = (items: readonly string[]) => {
    const body = actor(PLAYER)?.root.position, spots = place.def.hotspots ?? {};
    if (!body || state.player.path.length || runtime.busy) return;
    const at = viewIn(place, { position: body, target: body.clone().setY(body.y + 1), fov: 1 }).position;
    const hidden = place.world.assets.find((a) => items.includes(a.id) && a.at && hides(camera.position, [a.at[0] * METERS_PER_UNIT, (a.elevation ?? 0) + 0.15, a.at[1] * METERS_PER_UNIT], at));
    const hotspot = `hotspot-${hidden?.id}`, spot = spots[hotspot];
    if (spot) runtime.runEffects([{ type: "walkTo", hotspot }, { type: "face", facing: spot.facing ?? "back" }]);
  };

  const start = (items: readonly string[]) => {
    const claim = desk.claim("pruefungstisch", 20), still = calm(), born = clock, since = () => clock - born;
    const shot = (view: View): Shot => { const { position, target, fov } = poseOf(view), goal = toWorld(place, target); return { position: toWorld(place, position), target: goal, focus: goal, fov }; };
    // Was gerade läuft, etwa die Rückkehr einer gedrehten Kamera, läuft unter der Hinfahrt aus.
    const ways = (sec?: number) => { const glide = createGlide((t) => viewIn(place, claim.under(t - since()))); return { glide, sec: glide.go(0, () => table, sec).sec }; };
    let { glide, sec } = ways(still ? 0 : NEAR_SEC);
    // Hatte jemand die Kamera eben noch gedreht, ist der Weg länger. Dann nimmt sie sich die Zeit, die er braucht, mit Luft für ein Umkehren mittendrin.
    if (!still && !isCalm(calmOf((t) => poseOf(glide.viewAt(t)), 0, sec).map((c) => ({ ...c, pull: 1.5 * c.pull })))) ({ glide, sec } = ways());
    claim.cut(() => shot(glide.viewAt(since())));
    ride = {
      leave: born + Math.max(sec + 0.8, leaveAt(items.map((item) => bottles.get(item)!))),
      home() {
        if (still) return claim.release(0);
        const left = since(), way = backWay((t) => glide.viewAt(left + t), viewIn(place, claim.goal()));
        claim.release(way.sec, () => shot(way.from(since() - left)));
      },
    };
    stepAside(items);
  };

  /** Ein Fenster, ein Gespräch oder eine Sequenz geht vor. */
  const elsewhere = () => host.held || state.dialog !== undefined || state.cutscenes.length > 0;

  return {
    update(dt) {
      clock += dt;
      if (made.length && !host.heldBy(BOOK)) {
        const items = made;
        made = [];
        stop();
        if (!elsewhere()) start(items);
      } else if (ride && (clock >= ride.leave || elsewhere())) stop();
    },
    /** Eine Türfahrt hat das Pult geräumt. */
    reset() { ride = undefined; },
    dispose() { for (const off of offs) off(); },
  };
});
