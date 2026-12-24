// Viele Figuren nacheinander am selben Platz, für Bögen: farbig und dunkel. Aufruf nach `npm run figur -- … --bericht`:
// npm run shot -- --scene viewer --query "scene=bogen&figuren=<id>,<id>" --view all --size 480x800
import { exposePage } from "../../render/pageHook.ts";
import { figureSchema } from "../../world/characterRig.ts";
import { createFigureStage, PLACE } from "../figureStage.ts";
import { ours, type Shown } from "./figur.ts";

const FOLDER = "pruefung/", ids = (new URLSearchParams(location.search).get("figuren") ?? "").split(",").filter(Boolean);

async function start() {
  const stage = await createFigureStage(), pipeline = stage.openPipeline();
  let now: { id: string; figure: Shown } | undefined;
  const loop = () => { pipeline.render(); requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
  return {
    info: stage.info, output: stage.output,
    async show(view: string) {
      const [id, look] = view.split(".");
      if (now?.id !== id) {
        if (now) stage.scene.remove(now.figure.root);
        const spec = figureSchema.parse(await (await fetch(`/${FOLDER}${id}.json`)).json()), figure = await ours(id, spec, stage, { from: FOLDER });
        now = { id, figure };
        figure.root.position.copy(PLACE); figure.root.rotation.y = 0.38;
        stage.scene.add(figure.root);
        figure.rig.play("idle", { fade: 0 }); figure.rig.settle();
        for (let i = 0; i < 108; i++) figure.rig.update(1 / 60);
      }
      now.figure.show(look === "farbig" ? "farbig" : "bekannt");
    },
  };
}

export function run(): void {
  let app: Awaited<ReturnType<typeof start>> | undefined;
  const ready = start().then((a) => { app = a; }), need = () => app ?? (() => { throw new Error("Seite ist noch nicht bereit"); })();
  exposePage({ ready, views: ids.flatMap((id) => [`${id}.farbig`, `${id}.dunkel`]), info: () => ({ ...need().info, output: need().output, quality: "hoch" }), setView: (view) => need().show(view), async settle(frames) { for (let i = 0; i < frames; i++) await new Promise(requestAnimationFrame); } });
}
