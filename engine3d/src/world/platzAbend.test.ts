// Der Platz am Abend, ohne Browser: Klickziele, Schatten des Steins, Lichtzustände und Ansichten. Gerechnet wird mit den Kästen aus base.json.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { evalCondition, initialState } from "@engine/core/state/conditions.ts";
import { createRuntime } from "@engine/core/runtime/runtime.ts";
import type { Condition } from "@engine/core/schema/index.ts";
import { Matrix4, type Object3D, PerspectiveCamera, Ray, Vector3, Box3 } from "three/webgpu";
import { ROOT } from "../../tools/lib/alias.mjs";
import { GAMES } from "../../tools/lib/games.mjs";
import { hardNodes, LARGE } from "../features/director/hardSwitch.ts";
import { pictureShare } from "../features/director/pictureShare.ts";
import { fullName } from "./assets.ts";
import { loadGame } from "./loadGame.ts";
import { METERS_PER_UNIT as U } from "./roomFrame.ts";
import { followed, standardView } from "./standardView.ts";
import { put, readBuilt } from "./testMeshes.ts";

type P = [number, number, number];
type Lamp = { role?: string; layer?: string; figures?: boolean; position: P; target: P };
type Signal = { when: Condition; drives: { do: string; light?: string; mood?: string }[] };
const { worlds, content } = loadGame(GAMES.kapitel3), world = worlds.get("platz-abend")!, room = content.rooms.get("platz-abend")!.def;
const lamps = world.lights as unknown as Record<string, Lamp>, signals = world.signals as unknown as Record<string, Signal>;

/** Kopf und Füße der Figuren an ihren Plätzen (m) */
const TALL = 1.6;
const people = Object.fromEntries(room.characters!.map((c) => [c.character, [c.x * U, 0, c.y * U] as P]));
const GUTTA = people["cognitio-gutta-professor"]!, ASSENTIOR = people["assentior-atramentum"]!;
const standing = (id: string): P => { const { walkTo } = room.characters!.find((c) => c.character === id)!; return [walkTo.x * U, 0, walkTo.y * U]; };
/** Hier spricht Vita mit Gutta */
const VITA = standing("cognitio-gutta-professor");

type Body = { asset: string; hotspot: string | undefined; toBox: Matrix4; box: Box3; corners: Vector3[]; middle: Vector3 };
const bodies: Body[] = world.assets.flatMap(({ id, at = [0, 0], grey = [] }) => grey.filter((g) => !["stein-1", "stein-2", "stein-3", "frueher"].includes(g.part ?? "")).map((g): Body => {
  const place = new Matrix4().makeRotationY(((g.turn ?? 0) * Math.PI) / 180).setPosition(at[0] * U + g.at[0], g.at[1], at[1] * U + g.at[2]), [w, h, d] = g.box.map((v) => v / 2) as P;
  const corners = [-w, w].flatMap((x) => [-h, h].flatMap((y) => [-d, d].map((z) => new Vector3(x, y, z).applyMatrix4(place))));
  return { asset: id, hotspot: g.hotspot, toBox: place.clone().invert(), box: new Box3(new Vector3(-w, -h, -d), new Vector3(w, h, d)), corners, middle: new Vector3().applyMatrix4(place) };
}));

/** Der erste Kasten auf dem Weg von `from` nach `to` */
function firstHit(from: Vector3, to: Vector3, among = bodies): Body | undefined {
  let best: Body | undefined, near = Infinity;
  for (const b of among) {
    const a = from.clone().applyMatrix4(b.toBox), ray = new Ray(a, to.clone().applyMatrix4(b.toBox).sub(a).normalize()), hit = ray.intersectBox(b.box, new Vector3());
    if (hit && hit.distanceTo(a) < near) { near = hit.distanceTo(a); best = b; }
  }
  return best && near < from.distanceTo(to) + 0.5 ? best : undefined;
}

function cameraOf({ position, target, fov }: { position: readonly number[]; target: readonly number[]; fov: number }): PerspectiveCamera {
  const c = new PerspectiveCamera(fov, 16 / 9, 0.1, 100);
  c.position.set(...(position as P)); c.lookAt(new Vector3(...(target as P))); c.updateMatrixWorld();
  return c;
}
const standard = (x: number) => { const view = standardView(world); return cameraOf({ ...view, ...followed(view, [x / U, 1200]) }); };
const inside = (p: Vector3) => Math.abs(p.x) < 1 && Math.abs(p.y) < 1 && p.z < 1;
const head = ([x, , z]: P) => new Vector3(x, TALL, z);

test("FA-E-31: Aus der Ansicht des Abendplatzes trifft ein Klick jedes Ziel, das im Bild liegt", () => {
  const targets = Object.keys(room.hotspots!), seen = new Set<string>();
  for (const x of [2.5, 6, 10]) {
    const camera = standard(x);
    for (const id of targets) {
      const own = bodies.filter((b) => b.hotspot === id), shown = own.filter((b) => inside(b.middle.clone().project(camera)));
      if (!shown.length) continue;
      assert.ok(shown.some((b) => [...b.corners.map((c) => c.clone().lerp(b.middle, 0.1)), b.middle].some((p) => inside(p.clone().project(camera)) && firstHit(camera.position, p)?.hotspot === id)), `${id} ist von x ${x} aus verdeckt`);
      seen.add(id);
    }
  }
  assert.deepEqual([...seen].sort(), targets.sort());
});

/** Steht an dieser Stelle der Stein vor der Sonne? */
const behindStone = ([x, , z]: P, y: number) => {
  const { position, target } = lamps.sonne!, toSun = new Vector3(...position).sub(new Vector3(...target)), from = new Vector3(x, y, z);
  return firstHit(from, from.clone().add(toSun), bodies.filter((b) => b.asset === "platz-abend-stein")) !== undefined;
};

test("FA-E-34: Der Schatten des Steins fällt neben die Figuren und trifft nur, wer am Stein steht", () => {
  for (const [name, at] of Object.entries({ GUTTA, ASSENTIOR, VITA })) for (const y of [0.1, 0.8, TALL]) for (const side of [-0.25, 0.25]) assert.equal(behindStone([at[0] + side, 0, at[2]], y), false, `${name} in ${y} m Höhe`);
  const { walkTo } = room.hotspots!["hotspot-stein"]!;
  for (const y of [0.1, 0.8, 1.2]) assert.ok(behindStone([walkTo!.x * U, 0, walkTo!.y * U], y), `am Stein in ${y} m Höhe`);
});

test("FA-E-34: In jedem Spielstand gilt genau ein Lichtzustand, Glut und Schein leuchten nie zugleich", () => {
  const states = Object.entries(signals).filter(([id]) => /^licht-(anfang|a|b)$/.test(id.replace(/^.*[./]/, "")));
  assert.equal(states.length, 3);
  for (let n = 0; n < 4; n++) {
    const flags = new Set(["k3.platz.a", "k3.platz.b"].filter((_, i) => n & (1 << i))), now = states.filter(([, s]) => evalCondition(s.when, { ...initialState(), flags }));
    assert.equal(now.length, 1, `${[...flags].join(" und ") || "Anfang"}: ${now.map(([id]) => id).join(", ")}`);
    const lit = now[0]![1].drives.map((d) => d.light);
    assert.ok(!(lit.includes("glut") && lit.includes("schein-a")));
  }
});

test("FA-E-55: Am Abendplatz tragen nur Glut, Risse und Schein keine Rolle, und ihre Stimmungen tönen nicht", () => {
  const plain = Object.entries(lamps).filter(([, l]) => !l.role).map(([id]) => id).sort();
  assert.deepEqual(plain, ["glut", "glutgrund", "luft-a", "rissschein", "saum-a", "schein-a", "sonne-a"]);
  const { moods } = JSON.parse(fs.readFileSync(path.join(ROOT, "kapitel3/world3d/effekte/stimmungen.json"), "utf8")) as { moods: Record<string, object> };
  for (const id of ["platz-a", "platz-b"]) assert.deepEqual(Object.keys(moods[id]!).sort(), ["contrast", "exposure"], id);
});

test("FA-E-37: Am Abendplatz stehen die Köpfe vor dem Himmel, in der Wahl über 45 Prozent der Bildhöhe", () => {
  const height = (p: Vector3, camera: PerspectiveCamera) => p.project(camera).y;
  for (const x of [2.5, 6, 10]) {
    const camera = standard(x), horizon = height(new Vector3(camera.position.x, camera.position.y, -10_000), camera);
    for (const at of [GUTTA, ASSENTIOR, VITA]) assert.ok(height(head(at), camera) > horizon, `Kopf bei ${at.join("/")} von x ${x} aus`);
  }
  const camera = cameraOf(world.cameras["gespraech-s6w5-wahl-player"]!);
  for (const at of [GUTTA, ASSENTIOR]) { const p = head(at).project(camera); assert.ok(Math.abs(p.x) < 0.9 && (p.y + 1) / 2 > 0.45, `Kopf auf ${Math.round((p.y + 1) * 50)} %`); }
});

test("FA-E-37: Am Abendplatz hat jeder Sprecher in jedem Gespräch eine Ansicht, und niemand steht vor ihm", () => {
  const places: Record<string, P> = { player: VITA, "cognitio-gutta-professor": GUTTA, "assentior-atramentum": ASSENTIOR };
  for (const dialog of ["s6w5-ankunft", "s6w5-wahl", "s6w5-wahl-2", "s6w5-letztes"]) {
    const speakers = new Set(["player", ...JSON.stringify(content.dialogs.get(dialog)).matchAll(/"speaker":"([^"]+)"/g)].map((m) => (typeof m === "string" ? m : m[1]!)));
    for (const who of speakers) {
      const view = world.cameras[`gespraech-${dialog}-${who}`];
      assert.ok(view, `${dialog}: ${who} hat keine Ansicht`);
      if (dialog === "s6w5-letztes") continue; // dort stehen beide woanders, eine Ansicht zeigt beide
      const camera = cameraOf(view), face = head(places[who]!), p = face.clone().project(camera);
      assert.ok(inside(p) && Math.abs(p.x) < 0.6, `${dialog}: ${who} liegt nicht im Bild`);
      assert.equal(firstHit(camera.position, face), undefined, `${dialog}: ein Ding steht vor ${who}`);
      const way = new Ray(camera.position, face.clone().sub(camera.position).normalize()), far = camera.position.distanceTo(face);
      for (const [other, at] of Object.entries(places)) if (other !== who && camera.position.distanceTo(head(at)) < far) assert.ok(way.distanceToPoint(head(at)) > 0.35, `${dialog}: ${other} steht vor ${who}`);
    }
  }
});

test("FA-E-79: Bei den Schattenbildern am Abendplatz sind weder Figuren noch Stadt noch Ring zu sehen, und die Fläche ist ganz im Bild", () => {
  const camera = cameraOf(world.cameras.schattenbild!), below = (p: Vector3) => p.applyMatrix4(camera.matrixWorldInverse).z > 0 || p.applyMatrix4(camera.projectionMatrix).y < -1;
  for (const b of bodies) for (const c of b.corners) assert.ok(below(c.clone()), `${b.asset} ist im Bild`);
  // Die Türme der Stadt reichen bis 5,9 m, höher als ihr Kasten
  for (const p of [head(GUTTA), head(ASSENTIOR), head(VITA), new Vector3(-8, 5.9, -31.7), new Vector3(-8, 5.9, -39)]) assert.ok(below(p.clone()), p.toArray().join("/"));
  const looks = Object.values(world.epilogs);
  assert.ok(looks.length > 0);
  for (const { position: [x, y, z], size: [w, h], camera: name } of looks) {
    assert.equal(name, "schattenbild");
    for (const sx of [-0.5, 0.5]) for (const sy of [-0.5, 0.5]) assert.ok(inside(new Vector3(x + sx * w, y + sy * h, z).project(camera)));
  }
});

test("FA-E-86: Nach der Ankunft am Abendplatz ist die Erinnerung vorbei, auch wenn man sie überspringt", () => {
  for (const jump of [false, true]) {
    const rt = createRuntime(content, { room: "platz-abend", spawn: "start" }), past = () => rt.state.flags.has("k3.platz.frueher");
    rt.start();
    assert.ok(past(), "beginnt mit der Erinnerung");
    if (jump) for (let i = 0; i < 20 && rt.busy; i++) assert.ok(rt.dispatch({ type: "skip" }).ok);
    else for (let t = 0; t < 60_000 && rt.busy; t += 100) rt.tick(100);
    assert.equal(rt.busy, false);
    assert.equal(past(), false, jump ? "übersprungen" : "zu Ende gesehen");
  }
});

test("FA-E-86: Der Schnitt von früher auf heute füllt einen großen Teil des Bildes, wo Vita auch steht", async () => {
  const wanted = new Set(hardNodes(world)), parts: Object3D[] = [];
  for (const { id } of world.assets) if (fs.existsSync(path.join(ROOT, `assets-out/${id}.glb`))) {
    const root = put(await readBuilt(id), world, id);
    root.position.sub(new Vector3(...world.frame.position)); // `standard` rechnet in Metern des Raums
    root.traverse((o) => { if (wanted.has(fullName(o))) parts.push(o); });
  }
  for (const x of [2.5, 6, 10]) { const share = pictureShare(parts, standard(x)); assert.ok(share > 1.5 * LARGE, `${x}: ${share.toFixed(2)}`); }
});
