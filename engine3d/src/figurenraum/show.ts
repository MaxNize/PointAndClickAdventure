// Eine Vorstellung: Ort, Figuren, Kamera und Bildschleife. Wechselt der Raum oder kommt eine Lieferung dazu, beginnt eine neue.
import { PerspectiveCamera, Plane, Raycaster, Vector2, Vector3 } from "three/webgpu";
import { watchCanvasSize } from "../app/canvasSize.ts";
import type { GameContent } from "../app/content.ts";
import { createFrameGate } from "../app/frameGate.ts";
import { outputSize } from "../app/graphics.ts";
import { createGraphicsStore, readGraphicsAddress } from "../app/graphicsStore.ts";
import { createSettings } from "../app/settings.ts";
import { applyFabricLook } from "../world/fabricLook.ts";
import { NIGHT_ON, setNightLook } from "../materials/night.ts";
import { createRenderer } from "../render/renderer.ts";
import { loadGlb, type LoadedAsset } from "../world/assets.ts";
import { clamp, type View } from "./address.ts";
import type { Body } from "./body.ts";
import { cameraStand, FOV } from "./camera.ts";
import { createHero, type Hero, type Versions } from "./hero.ts";
import { createOverlay } from "./overlay.ts";
import type { Place, Report } from "./place.ts";
import { createRoomPlace } from "./roomPlace.ts";
import { chooseFigure, chooseOther, fineKey, versionsOf, type Entry } from "./roster.ts";
import { createSharpness } from "./sharpness.ts";
import { createStudioPlace } from "./studioPlace.ts";

export type Show = {
  readonly room: View["room"];
  readonly hero: Hero;
  /** Geladene Fassungen einer Figur, auch wenn gerade eine andere gewählt ist */
  versions(key: string): Versions | undefined;
  set(view: View): void;
  /** Klick ins Bild, Fensterpunkt. `false`: Dorthin kann man nicht gehen. */
  walkTo(x: number, y: number): boolean;
  /** Ruft nach jedem Bild */
  onFrame(listener: () => void): () => void;
  picture(): Promise<Blob>;
  readonly output: readonly [number, number];
  readonly info: Awaited<ReturnType<typeof createRenderer>>["info"];
  readonly place: Place;
  readonly camera: PerspectiveCamera;
  dispose(): void;
};
export type ShowInput = { canvas: HTMLCanvasElement; paper: HTMLCanvasElement; content: GameContent; entries: readonly Entry[]; view: View; report: Report; cache: Map<string, Promise<LoadedAsset>> };

/** Abstand der zweiten Figur nach rechts, in Metern */
const BESIDE = 0.95;
const MAX_STEP = 0.1;
/** So lange (s) nach der letzten Bewegung gilt es als Stillstand, und so viele Bilder glättet ein gespeichertes Bild nach */
const REST = 0.4, SETTLE = 24;
/** Zum Beurteilen: jeder Bildpunkt gerechnet statt hochskaliert, mit derselben Kantenglättung wie im Spiel */
const SHARP = { output: "1080p", upscale: "native" } as const;

async function loadFigures(entries: readonly Entry[], cache: ShowInput["cache"], report: Report) {
  let done = 0;
  const all = await Promise.all(entries.map(async (entry) => {
    if (!cache.has(entry.glb)) cache.set(entry.glb, loadGlb(entry.glb));
    try { return { entry, asset: await cache.get(entry.glb)! }; }
    catch (e) { cache.delete(entry.glb); console.error(`figurenraum.load-failed: ${entry.name} lädt nicht: ${String(e)}`); return undefined; }
    finally { report(0.05 + (0.25 * ++done) / entries.length, "Die Figuren kommen herein"); }
  }));
  return all.filter((f) => f !== undefined);
}

export async function createShow({ canvas, paper, content, entries, view: start, report, cache }: ShowInput): Promise<Show> {
  const area = watchCanvasSize(canvas), { renderer, info } = await createRenderer({ canvas });
  const wanted = readGraphicsAddress(new URLSearchParams(location.search)), sharpness = createSharpness(wanted.upscale === undefined);
  // Figuren beurteilt man auf jedem Rechner in derselben Stufe, deshalb zählt die erkannte Grafik hier nicht.
  const graphics = createGraphicsStore({ address: { ...SHARP, ...wanted }, machine: { webgpu: info.backend === "webgpu", gpu: "eigen" } });
  applyFabricLook();
  setNightLook(content.nightLook.stages, content.nightLook.wave);
  const camera = new PerspectiveCamera(FOV, 16 / 9, 0.05, 60), figures = await loadFigures(entries.flatMap(versionsOf), cache, report);
  const input = { renderer, camera, settings: createSettings({}, graphics), night: content.nightLook, figures, report };
  const place = start.room === "studio" ? createStudioPlace(input) : await createRoomPlace(content, start.room, input);
  const shown = entries.filter((e) => place.bodies.has(e.key)), bodyOf = (e: Entry) => place.bodies.get(e.key)!;
  const versions = (key: string): Versions | undefined => { const normal = place.bodies.get(key); return normal && { normal, fine: place.bodies.get(fineKey(key)) }; };
  const home = place.spot(start.at);
  let view = start, other: Body | undefined, stopped = false, output: [number, number] = [1, 1];
  const hero = createHero(versions(chooseFigure(shown, view.figure).key)!, place.front, view), paint = createOverlay(paper);
  place.scene.add(hero.treadmill.mesh);

  const anchor = home.clone(), target = new Vector3(), middle = new Vector3(), side = new Vector3(Math.cos(place.front), 0, -Math.sin(place.front));
  const aim = (dt: number) => {
    anchor.lerp(hero.position, 1 - Math.exp(-dt * 6));
    // Zu zweit steht die Mitte zwischen beiden im Bild, im Gesicht nur die gewählte.
    middle.lerp(target.copy(side).multiplyScalar(other && !view.walk ? (BESIDE / 2) * (1 - clamp(view.zoom, 0, 1)) : 0), 1 - Math.exp(-dt * 8));
    const height = Math.max(hero.body.entry.spec.height, other?.entry.spec.height ?? 0), stand = cameraStand(view, { height, face: hero.body.face, front: place.front });
    camera.position.copy(anchor).add(middle).add(target.set(...stand.offset));
    camera.lookAt(target.copy(anchor).add(middle).add(new Vector3(...stand.target)));
    camera.updateMatrixWorld();
  };
  const dress = (snap: boolean) => {
    NIGHT_ON.value = view.look === "farbig" ? 0 : 1;
    for (const b of [...hero.bodies, ...(other ? [other] : [])]) b.dress(view.look, { snap });
  };
  /** Wer im Bild steht. Die zweite Figur steht ruhig auf ihrem Platz, immer in der normalen Fassung. */
  const cast = () => {
    const next = versions(chooseFigure(shown, view.figure).key)!, entry = chooseOther(shown, view.other, next.normal.entry.key), beside = entry && bodyOf(entry);
    if (!hero.bodies.includes(next.normal)) hero.wear(next, view);
    for (const b of place.bodies.values()) b.root.visible = b === hero.body || b === beside;
    if (beside) { beside.root.position.copy(home).addScaledVector(side, BESIDE); beside.root.rotation.y = place.front; beside.root.updateMatrixWorld(true); if (beside !== other) beside.pose("idle", 0, true); }
    other = beside;
  };
  hero.put(home); hero.wear(versions(hero.bodies[0]!.entry.key)!, view); cast(); dress(true);
  aim(1e3);

  await area.ready;
  const resize = () => {
    output = outputSize(area.now, graphics.values.output);
    place.resize(...output);
    camera.aspect = output[0] / output[1];
    camera.updateProjectionMatrix();
  };
  resize();
  const listeners = new Set<() => void>(), shots: { left: number; done(b: Promise<Blob>): void }[] = [];
  let calm = 0;
  /** Bewegt sich etwas? Ein bestelltes Bild gilt als Stillstand, dann steht es scharf. */
  const refine = (dt: number) => {
    calm = hero.moving || view.spin ? 0 : calm + dt;
    const upscale = sharpness.next(dt, calm < REST && !shots.length) ? wanted.upscale ?? SHARP.upscale : "balanced";
    if (upscale !== graphics.values.upscale) { graphics.change({ upscale }); place.refine(); }
  };
  const copy = () => {
    const sheet = new OffscreenCanvas(canvas.width, canvas.height), g = sheet.getContext("2d")!;
    g.drawImage(canvas, 0, 0);
    if (view.ruler) g.drawImage(paper, 0, 0, sheet.width, sheet.height);
    return sheet.convertToBlob({ type: "image/png" });
  };
  let time = 0;
  const frame = (dt: number) => {
    if (area.settle()) resize();
    time += dt;
    refine(dt);
    hero.update(dt, view);
    if (view.hold === undefined) other?.update(dt); // Angehalten stehen beide, sonst blinzelt die zweite auf dem Bild gerade
    aim(dt);
    for (const b of hero.bodies) b.glow(dt);
    other?.glow(dt);
    place.frame(dt, time, camera.position.distanceTo(target));
    paint.draw({ camera, feet: hero.position, bodies: other ? [hero.body, other] : [hero.body], ruler: view.ruler });
    for (const shot of [...shots]) if (--shot.left <= 0) { shots.splice(shots.indexOf(shot), 1); shot.done(copy()); }
    for (const listener of listeners) listener();
  };
  // Die ersten Bilder bauen Schatten und Bildkette auf, gezeigt wird erst danach.
  report(0.95, "Gleich fertig");
  for (let i = 0; i < 12; i++) { frame(0); await new Promise(requestAnimationFrame); }
  const gate = createFrameGate(performance.now());
  const loop = (now: number) => {
    if (stopped) return;
    const ms = gate.tick(now, graphics.values.fps);
    if (ms !== undefined) frame(Math.min(MAX_STEP, ms / 1000));
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);

  const ray = new Raycaster(), hit = new Vector3();
  return {
    room: start.room, hero, versions, place, camera, info, get output() { return output; },
    set(next) {
      const before = view, changed = (Object.keys(next) as (keyof View)[]).filter((k) => next[k] !== before[k]);
      view = next;
      // Beim Wechsel der Fassung bleibt auch die Schärfe, wie sie ist: Verglichen wird im Stillstand
      if (changed.some((k) => k !== "detail")) calm = 0;
      hero.set(next, before);
      if (next.figure !== before.figure || next.other !== before.other) {
        cast(); dress(true);
        // Angehalten gleitet auch die Kamera nicht, sonst entstünde das nächste Bild noch unterwegs.
        if (next.hold !== undefined) aim(1e3);
        return;
      }
      if (next.detail !== before.detail) cast();
      if (next.look !== before.look) dress(false);
    },
    walkTo(x, y) {
      const box = canvas.getBoundingClientRect();
      ray.setFromCamera(new Vector2(((x - box.left) / box.width) * 2 - 1, 1 - ((y - box.top) / box.height) * 2), camera);
      const ground = new Plane(new Vector3(0, 1, 0), -hero.position.y), path = ray.ray.intersectPlane(ground, hit) && place.path(hero.position, hit);
      if (path) hero.go(path);
      return Boolean(path);
    },
    onFrame(listener) { listeners.add(listener); return () => void listeners.delete(listener); },
    picture: () => new Promise((done) => shots.push({ left: SETTLE, done })),
    dispose() { stopped = true; area.dispose(); place.dispose(); renderer.dispose(); listeners.clear(); },
  };
}
