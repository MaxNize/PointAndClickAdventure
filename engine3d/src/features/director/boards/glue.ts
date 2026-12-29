// Der Leim (FA-E-62): Er quillt nacheinander als dünner Wulst aus den Fugen, danach läuft einmal ein feiner Glanz an ihnen entlang.
// Richtig gelegt bleibt alles gerade, falsch gelegt zieht der Leim es krumm. Erst daran sieht man es.
import { Box3, Color, MathUtils, MeshStandardNodeMaterial, type Mesh, type Node, type Object3D } from "three/webgpu";
import { color, mix, normalView, positionLocal, positionViewDirection, uniform } from "three/tsl";
import type { Layout } from "./layout.ts";
import type { Pose } from "./motion.ts";
import { TIMES } from "./times.ts";

/** So verzieht sich, was falsch liegt, von oben nach unten: Grad und Meter zur Seite */
const BENT = [[-11, 0.006], [8, -0.004], [-7, 0.004], [10, -0.005], [-13, 0.007]] as const;
const bent = (i: number) => BENT[i % BENT.length]!;
const FAR = 9;

/** `seams`: Leim je Fuge, Ursprung auf der Mittellinie der Fuge. */
export function createGlue(seams: readonly Object3D[]) {
  const material = new MeshStandardNodeMaterial({ roughness: 0.22 }), width = seams[0] ? new Box3().setFromObject(seams[0]).max.x - new Box3().setFromObject(seams[0]).min.x : 1;
  // Durchscheinend: am Rand, wo der Leim dünn ist, heller und gelber. Der Glanz läuft von links nach rechts über die Fuge, `run` ist sein Ort.
  const thin = normalView.dot(positionViewDirection).clamp(0, 1).oneMinus(), run = uniform(FAR).onObjectUpdate(({ object }) => (object as Mesh).userData.run as number);
  const shine = positionLocal.x.div(width / 2).sub(run).div(0.28).pow2().negate().exp() as unknown as Node<"float">, honey = mix(color(new Color("#6e3f10")), color(new Color("#cf9038")), thin);
  material.colorNode = honey; material.emissiveNode = honey.mul(0.1).add(color(new Color("#ffb050")).mul(shine).mul(1.1));
  const meshes = seams.map((seam) => { const all: Mesh[] = []; seam.traverse((o) => { if ((o as Mesh).isMesh) { (o as Mesh).material = material; o.userData.run = FAR; all.push(o as Mesh); } }); seam.visible = false; return all; });
  return {
    material,
    /** `t`: Sekunden seit dem Bestätigen, ohne Angabe ist kein Leim zu sehen. Verzieht `poses`, wenn es falsch lag. */
    update(t: number | undefined, wrong: boolean, layout: Pick<Layout, "slots" | "on">, poses: ReadonlyMap<string, Pose>) {
      const slots = layout.slots(), pull = t === undefined || !wrong ? 0 : MathUtils.smootherstep(t, TIMES.pull, TIMES.pulled);
      seams.forEach((seam, i) => {
        const grown = t === undefined ? 0 : MathUtils.smootherstep(t, i * TIMES.apart, i * TIMES.apart + TIMES.swell);
        seam.visible = grown > 0;
        seam.position.set(pull * (bent(i)[1] + bent(i + 1)[1]) * 0.5, seam.position.y, slots[i]!.z + slots[i]!.long / 2);
        // Aus der Fuge heraus: Er beginnt unter der Oberfläche des Metalls.
        seam.scale.set(0.9 + 0.1 * grown, 0.94 + 0.06 * grown, 1);
        for (const mesh of meshes[i]!) mesh.userData.run = t === undefined ? FAR : -1.8 + (3.6 * (t - TIMES.shine - i * TIMES.next)) / TIMES.run;
      });
      if (pull) slots.forEach((_, i) => { const p = poses.get(layout.on(i) ?? ""); if (p) { p.x = pull * bent(i)[1]; p.angle += (pull * bent(i)[0] * Math.PI) / 180; } });
    },
    dispose() { material.dispose(); },
  };
}
