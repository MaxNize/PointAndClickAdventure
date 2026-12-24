// Der Gang als Bildfolge, geliefert und korrigiert, von der Seite auf Höhe der Füße. Die Figur geht wirklich durch den Raum, die
// helle Leiste liegt dort, wo im Stand der Ballen steht. Aufruf: viewer.html?scene=gang&figur=<id>, Ansichten vorher-0 bis nachher-5:
// npm run shot -- --scene viewer --query "scene=gang&figur=<id>" --view all --size 2560x1440
import { BoxGeometry, Mesh, MeshBasicNodeMaterial, Vector3, type AnimationClip } from "three/webgpu";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { exposePage } from "../../render/pageHook.ts";
import { figureSchema } from "../../world/characterRig.ts";
import { readFigureFiles } from "../../world/worldFiles.ts";
import { createFigureStage, PLACE } from "../figureStage.ts";
import { ours, sources, type Shown } from "./figur.ts";

/** Anteile der Runde des linken Fußes: steht flach, stößt ab, löst sich, schwingt */
const PHASES = [0.3, 0.5, 0.56, 0.6, 0.63, 0.66], KINDS = ["vorher", "nachher"] as const, TURN = Math.PI / 2, ROUNDS = 2;

async function start(id: string) {
  const spec = figureSchema.parse(readFigureFiles()[id]), stage = await createFigureStage(), delivered = (await new GLTFLoader().loadAsync(await sources[`/assets-src/${id}/quelle/${id}.glb`]())).animations.find((c) => c.name === "walk") as AnimationClip;
  const shown: Record<string, Shown> = { vorher: await ours(id, spec, stage, { walk: delivered }), nachher: await ours(id, spec, stage) }, speed = (delivered.userData.stride as number) / delivered.duration;
  const mark = new Mesh(new BoxGeometry(0.004, 0.002, 0.5), new MeshBasicNodeMaterial({ color: 0xffb040 })), toe = new Vector3();
  stage.scene.add(mark);
  for (const s of Object.values(shown)) { s.root.rotation.y = TURN; s.root.visible = false; stage.scene.add(s.root); }
  /** Geht von vorn los und hält beim Anteil `phase` an. Die Kamera bleibt stehen. */
  const pose = ({ root, rig }: Shown, phase: number) => {
    const seconds = (ROUNDS + phase) * delivered.duration, step = 1 / 120, count = Math.round(seconds / step);
    root.position.set(PLACE.x - speed * (ROUNDS + 0.45) * delivered.duration, 0, PLACE.z);
    rig.play("walk", { fade: 0, restart: true }); rig.settle();
    for (let i = 0; i < count; i++) { root.position.x += speed * step; rig.update(step); }
    root.updateMatrixWorld(true);
  };
  const place = (s: Shown) => { pose(s, PHASES[0]); s.rig.bones.get("toe_l")!.getWorldPosition(toe); mark.position.set(toe.x, 0.003, PLACE.z); stage.camera.position.set(toe.x + 0.05, 0.24, PLACE.z + 2.3); stage.camera.lookAt(toe.x + 0.05, 0.16, PLACE.z); };
  const pipeline = stage.openPipeline(), loop = () => { pipeline.render(); requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
  return {
    info: stage.info, output: stage.output,
    show(view: string) {
      const [kind, n] = view.split("-");
      for (const [name, s] of Object.entries(shown)) s.show(name === kind ? "farbig" : "original");
      place(shown.nachher); pose(shown[kind], PHASES[Number(n)]);
    },
  };
}

export function run(): void {
  let app: Awaited<ReturnType<typeof start>> | undefined;
  const ready = start(new URLSearchParams(location.search).get("figur") ?? "cognitio-gutta-professor").then((a) => { app = a; }), need = () => app ?? (() => { throw new Error("Seite ist noch nicht bereit"); })();
  exposePage({ ready, views: KINDS.flatMap((k) => PHASES.map((_, i) => `${k}-${i}`)), info: () => ({ ...need().info, output: need().output, quality: "hoch" }), setView: (view) => need().show(view), async settle(frames) { for (let i = 0; i < frames; i++) await new Promise(requestAnimationFrame); } });
}
