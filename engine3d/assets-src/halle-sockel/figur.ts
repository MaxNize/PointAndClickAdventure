// Die Statue auf dem zweiten Sockel: Die Vorlage steht schon fest in ihrer Haltung, hier wird sie nur geglättet und vergoldet.
// Der Blick ist gesenkt, eine Hand offen angeboten. Gold wie bei der Statue daneben (../halle-statue/figur.ts).
import fs from "node:fs";
import type { BufferGeometry, Mesh } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { OLD } from "../halle-statue/figur.ts";
import { sha256, sumsOf } from "../kit/import/delivery.ts";
import { fail } from "../kit/import/read.ts";
import { finish } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";

const FILE = "vorlage.glb", MODEL = new URL("./quelle/vorlage.glb", import.meta.url), ORIGIN = new URL("./quelle/HERKUNFT.md", import.meta.url);
/** Größe gegen die Vorlage: So liegen die offenen Finger auf rund 1,2 m, und Schulter an Schulter mit dem Sockel daneben bleibt Luft */
const SCALE = 0.98;
/** Teil der Vorlage, Kante ab so vielen Grad, Helligkeit des Goldes */
type Cast = readonly [part: string, crease: number, tone: number];
export const CASTS: readonly Cast[] = [
  ["gesicht", 75, 0.1], ["auge", 80, 0.15], ["lid", 50, 0.1], ["falte", 60, -0.3], ["mund", 75, -0.1], ["haar", 55, -0.25], ["flechte", 55, 0], ["haut", 75, 0.1],
  ["tuch", 60, -0.05], ["hell", 60, 0.15], ["innen", 60, -0.35], ["leder", 50, -0.15], ["sohle", 40, -0.4], ["beschlag", 50, 0.1],
];

/** Liest die Vorlage: je Teil Punkte und Dreiecke. Eine andere Datei als in HERKUNFT.md bricht ab. */
async function template(): Promise<ReadonlyMap<string, { points: number[]; index: number[] }>> {
  const bytes = fs.readFileSync(MODEL);
  if (sumsOf(fs.readFileSync(ORIGIN, "utf8")).get(FILE) !== sha256(bytes)) fail("figure.source-changed", `${FILE} passt nicht zur Summe in HERKUNFT.md`);
  const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, "");
  return new Map(scene.children.map((o) => { const { attributes, index } = (o as Mesh).geometry; return [o.name, { points: Array.from(attributes.position!.array), index: Array.from(index!.array) }]; }));
}

/** Gold der Statue daneben, je Teil etwas heller oder dunkler */
export function gild(kit: Kit, g: BufferGeometry, tone: number): BufferGeometry {
  kit.paint(g, { tone: Math.max(-1, OLD.tone + tone), dirt: OLD.dirt });
  g.userData.painted = true;
  return g;
}

const PARTS = await template();
/** Alle Teile, vergoldet, Füße auf y = 0, Blick +Z */
export const statue = (kit: Kit): ReadonlyMap<string, BufferGeometry> =>
  new Map(CASTS.map(([name, crease, tone]) => [name, gild(kit, kit.place(finish(PARTS.get(name) ?? fail("figure.override-unused", `Das Teil „${name}“ gibt es in der Vorlage nicht`), { crease }), { scale: SCALE }), tone)]));
