// Abschied und Ankunft (FA-E-40): Was szenen.json zeigt, als Rechnung, ohne Bild. Zeiten, Verweise und die Ruhe jeder einzelnen Szene prüft room3d.
import assert from "node:assert/strict";
import test from "node:test";
import { MathUtils, PerspectiveCamera, Vector3 } from "three";
import { GAMES } from "../../../tools/lib/games.mjs";
import { calmOf } from "../../features/director/scenes/calm.ts";
import { valueAt } from "../../features/director/scenes/curve.ts";
import { flowsOf } from "../../features/director/scenes/flow.ts";
import { createGlide, poseOf, viewOf, type Glide, type View } from "../../features/director/scenes/glide.ts";
import { activeOf, stepAt } from "../../features/director/scenes/plays/walk.ts";
import { compileShot } from "../../features/director/scenes/track.ts";
import { loadGame } from "../../world/loadGame.ts";
import type { PlayOf } from "../../world/sceneSchema.ts";
import { heightAt } from "../forecourt/plan.ts";
import { LINE } from "../opening/ride.ts";
import { COMES, WAY } from "./comes.ts";

const { worlds, content } = loadGame(GAMES.hauptspiel!), LAST = "erster-schnitt", yard = worlds.get("vorplatz")!, chamber = worlds.get("zimmer")!;
const PARTS = ["cura-abschied", "box-geben", "cura-box", "cura-antwort", "gutta-kommt", "gutta-abholung"], GUTTA = "cognitio-gutta-professor", CURA = "cura-lana-adoptivmutter";
/** Anteil der Bildhöhe über jedem Kopf, solange jemand spricht: drei Zeilen Sprechblase samt Rand */
const ROOM_ABOVE = 0.17;
/** Hier ist die Kamera an den Händen, die Köpfe sind nicht im Bild. */
const CLOSE: ReadonlySet<string> = new Set(["cura-box 0", "cura-box 1"]);
const aim = (camera: PerspectiveCamera, view: View) => {
  const { position, target, fov } = poseOf(view);
  camera.fov = fov; camera.aspect = 16 / 9; camera.updateProjectionMatrix();
  camera.position.set(...position); camera.lookAt(...target); camera.updateMatrixWorld();
};
const home = ({ cameras }: typeof yard): View => { const { position, target, fov } = cameras.standard!; return viewOf(position, target, fov); };
const shotOf = (world: typeof yard, id: string, i = 0) => { const shot = world.scenes[id]!.shots[i]!; return { shot, at: compileShot(shot, { world }, () => home(world)) }; };
const figure = (world: typeof yard, id: string, who: string) => { const mine = (world.scenes[id]!.plays ?? []).filter((p): p is PlayOf<"figure"> => p.do === "figure" && p.who === who); return (t: number) => stepAt(activeOf(mine, () => t), t); };
const lasts = (id: string) => flowsOf(content, "cutscene", id)[0]!.t;
/** Alle Einstellungen des Abschieds der Reihe nach */
const SHOTS = PARTS.flatMap((part) => yard.scenes[part]!.shots.map((_, i) => ({ part, name: `${part} ${i}`, ...shotOf(yard, part, i) })));
/** Spielt die Gespräche durch, `pause`: Sekunden bis zur nächsten Einstellung. Der letzte Blick beginnt meist an der Standardansicht. */
function played(pause: number): { glide: Glide; end: number } {
  const glide = createGlide(home(yard));
  SHOTS.forEach(({ shot, at }, i) => glide.go(i * pause, at, shot.sec));
  return { glide, end: SHOTS.length * pause + 12 };
}

test("FA-E-40: Die Kamera des Abschieds gleitet, gleich wie schnell jemand weiterklickt, und bleibt über dem Boden", () => {
  for (const pause of [0.3, 1, 3, 8, 20]) {
    const { glide, end } = played(pause), calm = calmOf((t) => poseOf(glide.viewAt(t)), 0, end, 0.05), most = (of: "pull" | "pan" | "tilt" | "twist") => Math.max(...calm.map((c) => Math.abs(c[of])));
    assert.ok(most("pull") < 2 && most("pan") < 12 && most("tilt") < 6 && most("twist") < 12, `alle ${pause} s: ${most("pull").toFixed(2)} m/s², ${most("pan").toFixed(1)} und ${most("tilt").toFixed(1)}° je s, ${most("twist").toFixed(1)}°/s²`);
    for (let t = 0; t < end; t += 0.1) { const [x, y, z] = glide.viewAt(t).position; assert.ok(y - heightAt(x, z) > 0.8, `${t.toFixed(1)} s`); }
  }
});
test("FA-E-40: Über jedem Kopf bleibt Platz für die Sprechblase", () => {
  const camera = new PerspectiveCamera(), heads: [string, number, number, number][] = [["Cura", 2.25, 1.62, 2.2], ["Vita", 3.05, 1.62, 2.2]];
  for (const { part, name, at } of SHOTS) for (const t of CLOSE.has(name) ? [] : [0, 60]) {
    aim(camera, at(t));
    for (const [who, ...top] of part === "gutta-abholung" ? [...heads, ["Gutta", 5.05, 1.814, 2.1] as const] : heads) {
      const { x, y } = new Vector3(...top).project(camera);
      assert.ok(Math.abs(x) < 0.95 && (1 - y) / 2 > ROOM_ABOVE, `${name}, ${t} s, ${who}: ${x.toFixed(2)}, ${((1 - y) / 2).toFixed(3)}`);
    }
  }
});
test("FA-E-41: In der Nahaufnahme sind Box und Hände ganz im Bild und liegen unter der Sprechblase, ob Cura sie noch hält oder schon Vita", () => {
  // Hülle um Box und zufassende Hände, von ihrer Bodenmitte aus: 11 cm zu beiden Seiten, 12 cm nach vorn und hinten, von den Fingern darunter bis zum Deckel
  const camera = new PerspectiveCamera(), held: Record<string, [number, number]> = { "cura-box 0": [2.707, 0.977], "cura-box 1": [2.854, 0.963] };
  for (const { name, at } of SHOTS.filter((s) => CLOSE.has(s.name))) for (const t of [0, 60]) for (const x of [-0.11, 0.11]) for (const y of [-0.012, 0.141]) for (const z of [-0.12, 0.12]) {
    aim(camera, at(t));
    const [bx, by] = held[name]!, spot = new Vector3(bx + x, by + y, 2.2 + z).project(camera), top = (1 - spot.y) / 2;
    assert.ok(Math.abs(spot.x) < 0.95 && top > ROOM_ABOVE && top < 0.97, `${name}, ${t} s: ${spot.x.toFixed(2)}, ${top.toFixed(3)}`);
  }
});
test("FA-E-40: Der Lichtspalt unter der Tür liegt genau auf der Linie des Kapitelnamens", () => {
  const { position: [x, y, z], pitch, fov } = shotOf(chamber, "ankunft").at(0), half = Math.tan((fov * MathUtils.DEG2RAD) / 2), door = chamber.assets.find((a) => a.id === "tuer-zimmer")!;
  assert.ok(Math.abs(0.5 + (y / z - Math.tan(pitch * MathUtils.DEG2RAD)) / half / 2 - LINE.y) < 0.012);
  assert.ok(Math.abs(1 / (2 * z * half * (16 / 9)) - (LINE.to - LINE.from)) < 0.02, "der Spalt ist so breit wie die Linie");
  assert.ok(Math.abs(door.at![0] * 0.005 - x) < 1e-6);
});
test("FA-E-40: Die Ankunft endet genau auf der normalen Ansicht des Zimmers und steht, bevor die Szene endet", () => {
  const { shot, at } = shotOf(chamber, "ankunft", 1);
  assert.deepEqual(at(9), home(chamber));
  assert.ok(shot.after! + shot.sec! < lasts("ankunft"));
});
test("FA-E-40: Gutta und Vita gehen gemeinsam auf dem Boden, bleiben beim Ruf stehen, und Cura winkt noch, wenn sie weitergehen", () => {
  const vita = figure(yard, LAST, "player"), gutta = figure(yard, LAST, GUTTA), waves = (who: string) => yard.scenes[LAST]!.plays!.flatMap((p) => (p.do === "figure" && p.who === who ? (p.clips ?? []) : [])).at(-1)!;
  for (let t = 0; t < lasts(LAST); t += 0.1) {
    const [a, b] = [vita(t).at, gutta(t).at], apart = Math.hypot(a[0] - b[0], a[1] - b[1]);
    assert.ok(apart > 0.6 && apart < 2, `${t.toFixed(1)} s: ${apart.toFixed(2)} m`);
    for (const [x, z, ground] of [a, b]) assert.ok(Math.abs(heightAt(x, z) - ground) < 0.004, `${t.toFixed(1)} s: ${ground} statt ${heightAt(x, z).toFixed(3)} m`);
  }
  assert.equal(vita(6).moving, false);
  assert.ok(vita(waves("player")[2] + 1).moving && vita(waves(CURA)[2]).moving && waves(CURA)[1] < waves(CURA)[2]);
  assert.ok(WAY > COMES.near);
});
test("FA-E-40: Der letzte Blick dauert 15,4 s, und Gutta ist draußen, bevor die Zimmertür zugeht", () => {
  const door = chamber.scenes.ankunft!.plays!.find((p) => p.do === "door")!.open as [number, number][];
  assert.ok(Math.abs(lasts(LAST) - 15.4) < 0.05, `${lasts(LAST)} s`);
  assert.equal(valueAt(door, lasts("ankunft")), 0);
  assert.ok(figure(chamber, "ankunft", GUTTA)(door.at(-2)![0] + 0.4).at[1] < -0.4);
});
