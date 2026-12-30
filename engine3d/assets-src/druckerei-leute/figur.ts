// Die Vorlage der zwei Leute: eine gelieferte Figur, in einer Haltung eingefroren und auf einen Umriss gekürzt.
// Je Person steht hier, welche Teile sie trägt, wie viele Dreiecke jedes bekommt und wie dunkel es ist. Züge im Gesicht, Metall und alles
// Leuchtende bleiben weg: Beide stehen im Schatten und sollen nur als Menschen zu erkennen sein.
import fs from "node:fs";
import type { BufferGeometry } from "three";
import { sha256, sumsOf } from "../kit/import/delivery.ts";
import { frozen, type Still, stillPose } from "../kit/import/freeze.ts";
import { fail, readFigure, type Source, type SourcePart } from "../kit/import/read.ts";
import type { MaterialName } from "../../src/materials/names.ts";

const FILE = "statist-widerstand.glb", MODEL = new URL("./quelle/statist-widerstand.glb", import.meta.url), ORIGIN = new URL("./quelle/HERKUNFT.md", import.meta.url);

/** Liest die Vorlage. Eine andere Datei als in HERKUNFT.md bricht ab, wie bei jeder gelieferten Figur. */
export function template(): Promise<Source> {
  const bytes = fs.readFileSync(MODEL);
  if (sumsOf(fs.readFileSync(ORIGIN, "utf8")).get(FILE) !== sha256(bytes)) fail("figure.source-changed", `${FILE} passt nicht zur Summe in HERKUNFT.md`);
  return readFigure(bytes);
}

/** Teil der Vorlage: höchstens so viele Dreiecke, Material und Tönung */
export type Wear = readonly [part: string, triangles: number, material: MaterialName, tone: number];
export type Person = { still: Still; wears: readonly Wear[]; /** Eigene Teile zu denen der Vorlage */ own?: readonly SourcePart[] };
export type Cut = { material: MaterialName; tone: number; shape: BufferGeometry };

/** Alle Teile einer Person in ihrer Haltung, Füße auf y = 0, Blick +Z */
export async function person(source: Source, { still, wears, own = [] }: Person): Promise<Cut[]> {
  const pose = stillPose(source, still);
  return Promise.all(wears.map(async ([name, triangles, material, tone]) => {
    const part = source.parts.get(name) ?? own.find((p) => p.name === name) ?? fail("figure.override-unused", `Das Teil „${name}“ gibt es in der Vorlage nicht`);
    return { material, tone, shape: await frozen(part, pose, { error: 0.02, triangles, color: 0, loose: true }) };
  }));
}
