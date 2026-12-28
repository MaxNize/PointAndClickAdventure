// Rechenzeit von Figuren je Bild auf dem Prozessor, ohne Grafik: `node --import ./tools/lib/alias.mjs tools/bench/figures.ts`.
// Drei Figuren gehen zugleich, einmal alles und einmal nur die Schwungketten. Die erste Sekunde zählt nicht.
import fs from "node:fs";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { createCharacterRig, figureSchema } from "../../src/world/characterRig.ts";
import { loadFigure } from "../check/figure.ts";
import { specFile } from "../figuren/specFile.ts";

const id = process.argv[2] ?? "lio", count = 3, dt = 1 / 60;
const { root, clips } = await loadFigure(fs.readFileSync(`assets-out/${id}.glb`)), spec = figureSchema.parse(JSON.parse(fs.readFileSync(specFile(".", id), "utf8")));
const rigs = Array.from({ length: count }, () => { const own = clone(root), rig = createCharacterRig(own, clips, spec, { plant: true }); rig.play("walk", { fade: 0 }); rig.setSpeed(1.6); return { own, rig }; });
const all: number[] = [], chains: number[] = [];
for (let i = 0; i < 1260; i++) {
  let spent = 0;
  const start = performance.now();
  for (const { own, rig } of rigs) {
    own.position.z += 1.6 * dt;
    const inner = rig.springs.update;
    rig.springs.update = (s) => { const t = performance.now(); inner(s); spent += performance.now() - t; };
    rig.update(dt);
    rig.springs.update = inner;
  }
  if (i >= 60) { all.push(performance.now() - start); chains.push(spent); }
}
const at = (list: number[], q: number) => [...list].sort((a, b) => a - b)[Math.floor(q * (list.length - 1))]!.toFixed(2);
console.log(`${count} × ${id}, ms je Bild (Mitte / 95 %): Schwungketten ${at(chains, 0.5)} / ${at(chains, 0.95)}, ganze Figuren ${at(all, 0.5)} / ${at(all, 0.95)}`);
