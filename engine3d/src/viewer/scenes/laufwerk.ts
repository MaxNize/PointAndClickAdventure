// Etwas mit Beinen im Abendlicht, gerechnet mit demselben Laufwerk wie im Spiel. Die Ansichten fahren mit ihm mit.
// Aufruf: npm run shot -- --scene viewer --query "scene=laufwerk" --view seite,unten --time 12. Ansicht `flug` ist eine
// Kamerafahrt von 30 s. `ding=<asset>` nimmt assets-src/<asset>/laufwerk.json, Vorgabe gefaehrt.
import { PerspectiveCamera, PMREMGenerator, PointLight, Vector3, type Object3D } from "three/webgpu";
import { createLibrary } from "../../materials/library.ts";
import { exposePage } from "../../render/pageHook.ts";
import { createPipeline } from "../../render/pipeline.ts";
import { QUALITY } from "../../render/quality.ts";
import { createRenderer, setOutputSize } from "../../render/renderer.ts";
import { createCharacterRig, figureSchema } from "../../world/characterRig.ts";
import type { RoomFrame } from "../../world/roomFrame.ts";
import { METERS_PER_UNIT } from "../../world/roomFrame.ts";
import type { Room3D } from "../../world/schema.ts";
import { walker } from "../../world/walkerSchema.ts";
import { createWalkers } from "../../world/walkers.ts";
import { readFigureFiles } from "../../world/worldFiles.ts";
import { loadAsset } from "../asset.ts";
import { createField, fieldGround } from "./abendfeld.ts";

type V3 = [number, number, number];
/** So viele Sekunden vor dem Halt beginnt die Ansicht */
const LAST_SEC = 25;
/** Ort und Ziel vom Ding aus: x in Fahrtrichtung, z zur Kamera */
type Shot = { from: V3; to: V3; fov: number };
const SHOTS = {
  fern: { from: [14, 0.3, 199], to: [-3, 8, 0], fov: 10 }, feld: { from: [9, 0.9, 26], to: [-1.5, 3, 0], fov: 22 },
  seite: { from: [0, 1.35, 7.8], to: [0, 1.32, 0], fov: 30 }, schraeg: { from: [4.4, 1.75, 4.6], to: [0.1, 1.25, 0], fov: 38 }, oben: { from: [-3.6, 3.7, 4], to: [0, 1.5, 0], fov: 36 },
  hinten: { from: [-4.4, 0.42, 1.5], to: [0, 1.05, 0], fov: 46 }, unten: { from: [-0.9, 0.42, 1.75], to: [1.6, 0.95, -4], fov: 46 }, bauch: { from: [-1.5, 0.3, 0.4], to: [0.9, 1.15, -0.2], fov: 58 },
  bein: { from: [1.1, 0.75, 2.5], to: [1.5, 0.72, 1.1], fov: 34 }, fuss: { from: [0.75, 0.3, 2.0], to: [1.35, 0.16, 1.15], fov: 34 },
  fenster: { from: [0.35, 2.05, 3.1], to: [-0.12, 1.98, 0.4], fov: 26 }, scheibe: { from: [-0.1, 1.98, 1.35], to: [0.05, 1.99, 0], fov: 32 }, kopf: { from: [3.0, 1.5, 1.7], to: [1.55, 1.38, 0], fov: 30 },
} satisfies Record<string, Shot>;
/** Die Kamerafahrt: Zeit und Einstellung, dazwischen weich */
const FLIGHT: readonly (Shot & { t: number })[] = [
  { t: 0, from: [6, 0.7, 30], to: [0, 1.7, 0], fov: 20 }, { t: 4, from: [-6.5, 0.5, 7.5], to: [0, 1.3, 0.5], fov: 34 }, { t: 6.5, from: [-4.4, 0.42, 1.55], to: [0, 1.05, 0], fov: 46 },
  { t: 9.5, from: [-0.9, 0.42, 1.8], to: [2.2, 1.0, -6], fov: 44 }, { t: 12, from: [0.75, 0.6, 2.3], to: [3.2, 1.2, -6], fov: 42 }, { t: 14.5, from: [4.4, 1.5, 4.0], to: [0.6, 1.4, 0], fov: 42 },
  { t: 17, from: [1.4, 1.95, 4.6], to: [-0.1, 1.9, 0], fov: 34 }, { t: 20, from: [-0.1, 1.98, 1.65], to: [-0.1, 1.98, 0], fov: 32 }, { t: 22, from: [0.1, 1.97, 1.7], to: [-0.05, 1.96, 0], fov: 33 },
  { t: 25, from: [3.2, 1.2, 7.4], to: [0.6, 1.5, 0], fov: 34 }, { t: 31, from: [3.0, 1.1, 8.2], to: [0.6, 1.4, 0], fov: 34 },
];
const flightAt = (t: number): Shot => {
  const i = Math.max(0, FLIGHT.findLastIndex((k) => k.t <= t)), at = (n: number) => FLIGHT[Math.min(FLIGHT.length - 1, Math.max(0, n))]!, [a, b] = [at(i), at(i + 1)], u = b === a ? 0 : Math.min(1, (t - a.t) / (b.t - a.t));
  const slope = (n: number, of: (s: Shot) => number) => { const [p, q] = [at(n - 1), at(n + 1)]; return (of(q) - of(p)) / Math.max(0.1, q.t - p.t); };
  const run = (of: (s: Shot) => number) => { const h = b.t - a.t, m = slope(i, of) * h, n = slope(i + 1, of) * h, p = of(a), q = of(b); return p + m * u + (3 * (q - p) - 2 * m - n) * u ** 2 + (2 * (p - q) + m + n) * u ** 3; };
  const three = (k: "from" | "to"): V3 => [0, 1, 2].map((j) => run((s) => s[k][j]!)) as V3;
  return { from: three("from"), to: three("to"), fov: run((s) => s.fov) };
};

const BODY = /^(root|hips|spine|chest|neck|head|jaw|hair|shoulder|upperarm|forearm|hand|thumb|finger|index|thigh|shin|foot|toe)/;
/** Setzt eine Figur auf einen Sitz: Oberschenkel waagerecht, Schienen senkrecht, die Hände nach vorn */
async function sit(id: string, seat: Object3D, library: ReturnType<typeof createLibrary>, reach: number) {
  const figure = await loadAsset(id, library), rig = createCharacterRig(figure.root, figure.clips, figureSchema.parse(readFigureFiles()[id]));
  rig.play("idle", { fade: 0, restart: true }); rig.settle();
  figure.root.traverse((o) => { o.frustumCulled = false; });
  figure.look?.set("dunkel");
  seat.add(figure.root);
  // Rock und Umhang hingen durch den Boden: im Sitzen auf den Schoß gerafft
  const cloth = [...rig.bones].filter(([name]) => !BODY.test(name)).map(([, bone]) => bone);
  const hips = rig.bones.get("hips")!, turn = (bone: string, x: number) => rig.bones.get(bone)?.rotateX((x * Math.PI) / 180);
  return (dt: number) => {
    rig.update(dt);
    figure.root.position.y = 0.1 - hips.position.y;
    for (const bone of cloth) bone.scale.setScalar(0.12);
    for (const s of ["l", "r"]) { turn(`thigh_${s}`, -84); turn(`shin_${s}`, 82); turn(`upperarm_${s}`, -reach); turn(`forearm_${s}`, -28); }
  };
}

async function start() {
  const query = new URLSearchParams(location.search), canvas = document.getElementById("view") as HTMLCanvasElement, id = query.get("ding") ?? "gefaehrt";
  const { renderer, info } = await createRenderer({ canvas, forceWebGL: false }), quality = { ...QUALITY.hoch, renderScale: 1, antialias: "traa" as const, godrays: null, ssr: false, dof: false };
  const files = import.meta.glob<{ default: unknown }>("../../../assets-src/*/laufwerk.json"), def = walker.parse((await files[`../../../assets-src/${id}/laufwerk.json`]!()).default);
  const { scene, sun, follow } = createField(4096), library = createLibrary(), asset = await loadAsset(id, library);
  asset.root.traverse((o) => { if ((o as { isMesh?: boolean }).isMesh) o.receiveShadow = o.castShadow = true; });
  const node = (name: string) => (asset.names.includes(name) ? asset.node(name) : undefined);
  const frame = { floorAt: ([x, y]: [number, number]) => fieldGround(x * METERS_PER_UNIT, y * METERS_PER_UNIT) } as RoomFrame;
  const walkers = createWalkers({ walkers: { ding: def } } as unknown as Room3D, frame, () => ({ root: asset.root as never, node, clips: [] })), thing = walkers.all.get("ding")!;
  scene.add(asset.root);
  node("pivot:gefaehrt-laterne")?.traverse((o) => { o.userData.glow = 1.6; });
  node("light:gefaehrt-laterne")?.add(new PointLight(0xffb45c, 2.6, 7, 2));
  const seats = [["vita", "hinten", 14], ["cura-lana-adoptivmutter", "vorn", 46]] as const;
  const sitting = await Promise.all(seats.flatMap(([who, where, reach]) => { const seat = node(`anchor:gefaehrt-sitz-${where}`); return seat && query.get("leer") === null ? [sit(who, seat, library, reach)] : []; }));

  const camera = new PerspectiveCamera(30, 16 / 9, 0.05, 2200), from = new Vector3(), to = new Vector3(), output: [number, number] = [0, 0];
  let view: string = query.get("view") ?? "seite", clock = 0;
  const aim = () => {
    const s = view === "flug" ? flightAt(clock) : SHOTS[view as keyof typeof SHOTS] ?? SHOTS.seite, { x, z } = thing.body, floor = view === "fern" ? 0 : fieldGround(x, z);
    camera.position.copy(from.set(x + s.from[0], floor + s.from[1], z + s.from[2])); camera.fov = s.fov; camera.updateProjectionMatrix(); camera.lookAt(to.set(x + s.to[0], floor + s.to[1], z + s.to[2]));
    follow(asset.root.position);
  };
  const step = (dt: number) => { clock += dt; walkers.update(dt); walkers.apply(); for (const s of sitting) s(dt); aim(); };
  const resize = () => { output[0] = canvas.clientWidth; output[1] = canvas.clientHeight; setOutputSize(renderer, ...output); camera.aspect = output[0] / output[1]; };
  resize(); window.addEventListener("resize", resize);
  /** Wie im Spiel losgeschickt. Von einem langen Weg zeigt es nur das Ende, damit die Fahrt noch den Halt sieht. */
  const send = () => { walkers.sync(new Map([["ding", { on: true, kneel: true }]]), {}); thing.seek(Math.max(0, thing.arrival - LAST_SEC)); };
  send();
  step(0);
  scene.environment = new PMREMGenerator(renderer).fromScene(scene, 0, 0.1, 2000, { size: 256, position: new Vector3(asset.root.position.x, 4, 12) }).texture;
  scene.environmentIntensity = 0.55;
  const pipeline = createPipeline({ renderer, scene, camera, quality, sun });
  pipeline.controls.exposure.value = 0.95; pipeline.controls.bloomStrength.value = 0.35; pipeline.controls.vignette.value = 0.25; pipeline.controls.aoStrength.value = 0.9;
  let frozen = false, last = performance.now();
  const loop = (now: number) => { if (!frozen) step(Math.min(0.1, (now - last) / 1000)); last = now; pipeline.render(); requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
  return {
    info, output, setView(v: string) { view = v; aim(); },
    /** Vorwärts in kleinen Schritten, damit Bewegungsspuren und Glättung wie im Spiel sind, rückwärts von vorn */
    setTime(t: number) { frozen = true; if (t < clock) { clock = 0; send(); } while (clock < t - 1e-6) step(Math.min(1 / 60, t - clock)); aim(); },
  };
}

export function run(): void {
  let app: Awaited<ReturnType<typeof start>> | undefined;
  const ready = start().then((a) => { app = a; }), need = () => app ?? (() => { throw new Error("Seite ist noch nicht bereit"); })();
  exposePage({ ready, views: [...Object.keys(SHOTS), "flug"], info: () => ({ ...need().info, output: need().output, quality: "hoch" }), setView: (v) => need().setView(v), setTime: (t) => need().setTime(t), async settle(frames) { for (let i = 0; i < frames; i++) await new Promise(requestAnimationFrame); } });
}
