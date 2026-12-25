// Räumt ein Laborregal ein: hinten die hohe Reihe, vorn die kleine, dazwischen Lücken. Was leuchtet, hat seinen festen Platz
// (`Hero`), damit die Lampen in lights.json genau davor stehen. Der Rest folgt dem Zufall des Assets.
import type { Mesh, Object3D } from "three";
import type { MaterialName } from "../../src/materials/names.ts";
import type { V3 } from "../kit/solid.ts";
import { type Goods, jar, put, shelve, stack } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";
import { BACK } from "./cabinet.ts";
import { book, type Shape, vessel } from "./glass.ts";

export type Glow = "gruen" | "violett" | "wasser" | "rot" | "kupfer";
/** Leuchtendes Gefäß: Ort im Regal, Form, Höhe, Farbe, `calm` glimmt nur */
export type Hero = { at: V3; shape: Shape; h: number; glow: Glow; fill?: number; calm?: boolean };
/** Freier Platz auf einem Boden: Höhe, von x bis x, lichte Höhe, `books` Anteil der Bücher, `deep` false heißt nur eine Reihe */
export type Bay = { y: number; from: number; to: number; clear: number; books?: number; deep?: boolean };

const DARK: readonly MaterialName[] = ["wachs", "leder", "stein", "gusseisen", "papier"];
const SHAPES: readonly Shape[] = ["rund", "kegel", "flasche", "flasche", "zylinder", "bauch", "bauch"];

function one(kit: Kit, random: () => number, h: number): { goods: Goods; w: number } {
  const roll = random(), shape = SHAPES[Math.floor(random() * SHAPES.length)];
  if (roll < 0.2) return { goods: jar(kit, { r: h * 0.3, h, tag: random() < 0.6 ? { y: h * 0.42, w: h * 0.34, h: h * 0.24 } : undefined }), w: h * 0.62 };
  const wide: Record<Shape, number> = { rund: 0.64, kegel: 0.72, flasche: 0.45, zylinder: 0.28, bauch: 0.78 };
  return { goods: vessel(kit, { shape, h, fill: 0.15 + random() * 0.45, inside: roll < 0.42 ? undefined : DARK[Math.floor(random() * DARK.length)], tag: random() < 0.55, dust: 0.2 + random() * 0.4 }), w: h * wide[shape] };
}

function row(kit: Kit, random: () => number, { y, from, to, clear, books = 0 }: Bay, z: number, tall: [number, number], taken: readonly Hero[]): Goods[] {
  const out: Goods[] = [], blocked = (a: number, b: number) => taken.find((h) => Math.abs(h.at[1] - y) < 0.05 && Math.abs(h.at[2] - z) < 0.13 && b > h.at[0] - h.h * 0.42 && a < h.at[0] + h.h * 0.42);
  for (let x = from + 0.01; x < to - 0.03;) {
    const reading = random() < books, h = Math.min(clear - 0.03, reading ? 0.2 + random() * 0.1 : tall[0] + random() * (tall[1] - tall[0])), wide = 0.03 + random() * 0.025;
    const { goods, w } = reading ? { goods: book(kit, wide, h, random() * 1.4 - 0.9), w: wide + 0.001 } : one(kit, random, h), hit = blocked(x, x + w);
    if (hit) { x = hit.at[0] + hit.h * 0.42 + 0.005; continue; }
    if (x + w > to) break;
    out.push(put(kit, goods, { at: [x + w / 2, y + 0.001, z + (reading ? 0 : (random() - 0.5) * 0.03)], rotate: [0, reading ? 0 : (random() - 0.5) * 50, 0] }));
    x += w + (reading ? 0 : 0.008 + random() * random() * 0.09);
  }
  return out;
}

export function fill(kit: Kit, seed: string, bays: readonly Bay[], heroes: readonly Hero[]): Goods {
  const random = kit.rng(seed);
  return stack(...bays.flatMap((bay) => [
    ...row(kit, random, bay, BACK + 0.105, [0.2, 0.36], heroes),
    ...(bay.deep === false ? [] : row(kit, random, { ...bay, books: 0 }, BACK + 0.27, [0.09, 0.19], heroes)),
  ]));
}

/** So weit bricht ein Gefäß das Bild dahinter, in Metern. Alle Gläser eines Regals sind ein Netz: Aus dessen Größe gelesen, wären es 8 cm, und der Inhalt verschwände. */
const BENDS = 0.006;
/** Netze eines eingeräumten Regals, je Material eines */
export const display = (kit: Kit, goods: Goods): Mesh[] => shelve(kit, goods).map((mesh) => { if ((mesh.material as { name?: string }).name?.endsWith("glas")) mesh.userData.refract = BENDS; return mesh; });

/** Die leuchtenden Gefäße in zwei schaltbaren Teilen: `leuchten` und das leisere `glimmen`. `side` hält die Namen im Raum auseinander. */
export function shining(kit: Kit, side: "links" | "rechts", heroes: readonly Hero[]): Object3D[] {
  const lit = (calm: boolean, glow: number): Object3D => {
    const goods = stack(...heroes.filter((h) => Boolean(h.calm) === calm).map((h) => put(kit, vessel(kit, { shape: h.shape, h: h.h, fill: h.fill ?? 0.42, inside: `leuchten-${h.glow}`, dust: 0.12 }), { at: [h.at[0], h.at[1] + 0.001, h.at[2]] }))), all = display(kit, goods);
    for (const mesh of all) if ((mesh.material as { name?: string }).name?.startsWith("leuchten-") || mesh.name.includes("leuchten")) mesh.userData.glow = glow;
    return kit.part(`${calm ? "glimmen" : "leuchten"}-${side}`, ...all);
  };
  return [lit(false, 0.9), lit(true, 0.35)];
}
