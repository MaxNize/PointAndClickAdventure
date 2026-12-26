// Eine gelieferte Figur im Licht der Werkstatt: ihre Quelle, wie sie kam, daneben unsere Fassung farbig und dunkel in drei Stufen.
// Aufruf: viewer.html?scene=figur&figur=cura-lana-adoptivmutter, dazu clip, time und yaw (Grad). Alle Bilder:
// npm run shot -- --scene viewer --query "scene=figur&figur=<id>" --view all --size 760x1280
// Sitzend: `sitz=0.56` (Höhe des Sitzes in m), dazu `platte=0.79` (0 = keine), `drehung=25` (Grad zum Gang), `haltung=schreiben`, `blick=79`
// (Grad zur Seite), `aussehen=bekannt` `bank=bank-links-1` für eine Bank aus dem Bestand (`platz=1.1`: Ort darauf) und `reihe=figur,x,haltung,drehung,blick;…` für mehrere. Die Ansichten sind dann Kameras (viewer/seat.ts).
import { Group, MeshStandardNodeMaterial, type AnimationClip, type LightsNode, type Mesh, type MeshStandardMaterial, type Object3D } from "three/webgpu";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { NIGHT_ON } from "../../materials/night.ts";
import { exposePage } from "../../render/pageHook.ts";
import { createKnown } from "../../world/acquaintance.ts";
import { createCharacterRig, figureSchema, type CharacterRig, type FigureSpec } from "../../world/characterRig.ts";
import { createFigureLook } from "../../world/figureLook.ts";
import { readFigureFiles } from "../../world/worldFiles.ts";
import { createFigureStage, PLACE, type FigureStage } from "../figureStage.ts";
import { loadAsset } from "../asset.ts";
import { aim, bench, readSeats, realBench, SEAT_VIEWS, type Sitter } from "../seat.ts";

const LOOKS = ["original", "farbig", "fremd", "angesprochen", "bekannt"] as const;
type LookName = (typeof LOOKS)[number];
export const sources = import.meta.glob<string>("/assets-src/*/quelle/*.glb", { query: "?url", import: "default" });

export type Shown = { root: Object3D; rig: CharacterRig; show(look: LookName): void };

/** Materialien der Quelle, ausgeleuchtet von denselben Lampen wie unsere Figur. */
function relight(root: Object3D, lights: LightsNode): void {
  root.traverse((o) => {
    const mesh = o as Mesh;
    if (!mesh.isMesh) return;
    const from = mesh.material as MeshStandardMaterial, own = new MeshStandardNodeMaterial({ color: from.color, roughness: from.roughness, metalness: from.metalness, vertexColors: from.vertexColors, emissive: from.emissive, emissiveIntensity: from.emissiveIntensity, transparent: from.transparent, opacity: from.opacity, side: from.side });
    own.lightsNode = lights;
    mesh.material = own;
    mesh.castShadow = mesh.receiveShadow = true;
    if (from.name === "augenlicht") mesh.visible = false; // nur für den Scherenschnitt
  });
}

async function original(id: string, spec: FigureSpec, lights: LightsNode): Promise<Shown> {
  const load = sources[`/assets-src/${id}/quelle/${id}.glb`];
  if (!load) throw new Error(`Keine Quelle für „${id}“. Es gibt: ${Object.keys(sources).map((k) => k.split("/")[2]).join(", ")}`);
  const { scene, animations } = await new GLTFLoader().loadAsync(await load());
  relight(scene, lights);
  return { root: scene, rig: createCharacterRig(scene, animations, spec), show(look) { scene.visible = look === "original"; } };
}

/** `from`: Ordner der GLB. `walk` ersetzt den Gang, zum Vergleich mit dem gelieferten. */
export async function ours(id: string, spec: FigureSpec, { library, night }: Pick<FigureStage, "library" | "night">, { from = "", walk }: { from?: string; walk?: AnimationClip } = {}): Promise<Shown> {
  // Ohne `loadAsset`, denn die Netze der Stufen müssen vor `apply` da sein
  const { scene, animations } = await new GLTFLoader().loadAsync(`/${from}${id}.glb`) as { scene: Group; animations: AnimationClip[] };
  const look = createFigureLook(scene, library), known = createKnown(scene, spec.acquaintance!, night, { height: spec.height, look });
  library.apply(scene);
  const rig = createCharacterRig(scene, walk ? animations.map((c) => (c.name === "walk" ? walk : c)) : animations, spec);
  return {
    root: scene, rig,
    show(name) {
      const stage = ["fremd", "angesprochen", "bekannt"].indexOf(name);
      scene.visible = name !== "original";
      NIGHT_ON.value = stage < 0 ? 0 : 1;
      known.dress(stage < 0 ? "farbig" : "dunkel");
      known.set(Math.max(0, stage), { snap: true });
      known.update(0);
    },
  };
}

/** Schalter der Adresse. */
function options() {
  const query = new URLSearchParams(location.search), number = (key: string, or: number) => Number(query.get(key) ?? or);
  return { id: query.get("figur") ?? "unbekannte-person", clip: query.get("clip") ?? "idle", seconds: number("time", 1.8), turn: (number("yaw", 22) * Math.PI) / 180 };
}

/** Sitzende auf einer Bank, jede Ansicht ist eine Kamera */
async function seated(sitters: readonly Sitter[]) {
  const query = new URLSearchParams(location.search), files = readFigureFiles(), stage = await createFigureStage(), text = (key: string, or: string) => query.get(key) ?? or, clip = text("clip", "idle"), look = text("aussehen", "bekannt") as LookName, real = query.get("bank"), group = real ? realBench((await loadAsset(real, stage.library)).root, 0.8) : bench(sitters[0]!.rest, stage.figureLights, sitters.length > 1 ? 1.75 : 0.62), turned = new Group().add(group);
  group.position.x -= Number(text("platz", "0"));
  turned.position.copy(PLACE); stage.scene.add(turned); turned.updateMatrixWorld(true);
  for (const [i, { id, x, rest, posture, look: at }] of sitters.entries()) {
    const spec = figureSchema.parse(files[id] ?? files["unbekannte-person"]), { root, rig, show } = await ours(id, spec, stage);
    root.position.setX(x); turned.add(root); show(look);
    rig.rest(rest, posture); rig.lookAt(at && turned.localToWorld(at)); rig.play(clip, { fade: 0, from: i * 1.3 }); rig.settle();
    for (let n = 0; n < Number(text("time", "2.4")) * 60; n++) rig.update(1 / 60);
  }
  aim(stage.camera, "vorn", turned);
  const pipeline = stage.openPipeline(), loop = () => { pipeline.render(); requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
  return { info: stage.info, output: stage.output, show: (view: string) => aim(stage.camera, view, turned) };
}

async function start() {
  const sitters = readSeats(new URLSearchParams(location.search));
  if (sitters) return seated(sitters);
  const { id, clip, seconds, turn } = options(), files = readFigureFiles();
  if (!files[id]) throw new Error(`Keine Figur „${id}“. Es gibt: ${Object.keys(files).join(", ")}`);
  const spec = figureSchema.parse(files[id]), stage = await createFigureStage(), shown = [await original(id, spec, stage.figureLights), await ours(id, spec, stage)];
  for (const { root, rig: body } of shown) {
    root.position.copy(PLACE); root.rotation.y = turn;
    stage.scene.add(root);
    body.play(clip, { fade: 0 }); body.settle();
    for (let i = 0; i < Math.round(seconds * 60); i++) body.update(1 / 60);
  }
  const pipeline = stage.openPipeline(), show = (look: string) => { for (const s of shown) s.show(look as LookName); };
  // Alle Fassungen einmal zeichnen, damit jedes Programm steht
  for (const look of LOOKS) { show(look); pipeline.render(); await new Promise(requestAnimationFrame); }
  show("original");
  const loop = () => { pipeline.render(); requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
  return { info: stage.info, output: stage.output, show };
}

export function run(): void {
  let app: Awaited<ReturnType<typeof start>> | undefined;
  const ready = start().then((a) => { app = a; }, (e: unknown) => { document.getElementById("info")!.textContent = `Fehler: ${e instanceof Error ? e.message : String(e)}`; throw e; });
  const need = () => app ?? (() => { throw new Error("Seite ist noch nicht bereit"); })();
  exposePage({ ready, views: new URLSearchParams(location.search).has("sitz") ? SEAT_VIEWS : LOOKS, info: () => ({ ...need().info, output: need().output, quality: "hoch" }), setView: (look) => need().show(look), async settle(frames) { for (let i = 0; i < frames; i++) await new Promise(requestAnimationFrame); } });
}
