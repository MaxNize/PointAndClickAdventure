// Das Kit: alles, womit ein Asset gebaut wird. Läuft nur in Node. Ein Asset importiert `defineAsset` und bekommt in
// `build(kit)` den Rest. Beschreibung: docs/assets-bauen.md
import fs from "node:fs";
import { Group, InstancedMesh, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, Vector3, type Material } from "three";
import { isMaterialName, MATERIAL_PREFIX, MATERIALS, type MaterialName } from "../../src/materials/names.ts";
import { paintAO, type AoOptions } from "./ao.ts";
import { bevelBox, deform, extrude, lathe, tube } from "./geom.ts";
import { chain, chainLinks, head, ring, rivets, row, spring } from "./hardware.ts";
import { csg } from "./manifold.ts";
import { circle, curve, rect, roundCorners } from "./outline.ts";
import { noise, paint, paintColor, paintWear, rng } from "./paint.ts";
import { refine } from "./refine.ts";
import { merge, place, projectAgain, toMatrix } from "./solid.ts";
import { text7 } from "./text7.ts";
import type { AssetDef, Kit, KitBase, KitExtension, MeshOptions } from "./types.ts";

export type { AssetDef, GearSpec, Kit, KitBase, KitExtension, KitExtensions, MeshOptions } from "./types.ts";
export type { Placement, V2, V3 } from "./solid.ts";

export const defineAsset = (def: AssetDef): AssetDef => def;

/** Erweiterungen des Kits. Liegt die Datei da, wird ihr `extend` eingehängt. */
const EXTENSIONS = ["gears.ts", "sdf.ts", "rig.ts", "clip.ts", "trimmings.ts", "drape.ts", "curtain.ts", "sculpt.ts"];
const extensions: KitExtension[] = [];
for (const file of EXTENSIONS) {
  const url = new URL(file, import.meta.url);
  if (!fs.existsSync(url)) continue;
  const module = await import(url.href) as { extend?: KitExtension };
  if (module.extend) extensions.push(module.extend);
}

const NAME = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const named = <T extends Object3D>(object: T, prefix: string, name: string): T => {
  if (!NAME.test(name)) throw new Error(`Name „${name}“: nur Kleinbuchstaben, Ziffern und Bindestrich`);
  object.name = `${prefix}:${name}`;
  return object;
};

/** `add()` ohne Kinder meldet three als Fehler. */
const fill = (group: Group, children: Object3D[]): Group => (children.length ? group.add(...children) : group);

export type KitSession = { kit: Kit; ambient(): AoOptions | false };

export function createKit(id: string): KitSession {
  const materials = new Map<string, Material>(), boards = rng(`${id}/board`);
  let ambient: AoOptions | false = {}, painted = 0;
  const material = (name: MaterialName): Material => {
    let m = materials.get(name);
    if (!m) {
      if (!isMaterialName(name)) throw new Error(`Unbekanntes Material „${name as string}“. Neue Namen nur nach Absprache.`);
      const spec = MATERIALS[name];
      m = new MeshStandardMaterial({ color: spec.color, metalness: spec.metal, roughness: spec.rough, transparent: spec.transparent ?? false, opacity: spec.transparent ? 0.35 : 1 });
      m.name = MATERIAL_PREFIX + name;
      materials.set(name, m);
    }
    return m;
  };
  /** Was das Material braucht, aber nicht gesetzt ist: Wand-UV und Abnutzung. */
  const prepare = (geometry: Parameters<Kit["mesh"]>[0], name: MaterialName) => {
    const spec = MATERIALS[name];
    if (name.startsWith("bild") && !geometry.attributes.color) throw new Error(`Material ${name} braucht seine Farbe: vorher kit.paintColor(geometrie, "#e0a84f")`);
    let g = geometry;
    if (spec?.uv === "wall" && !g.userData.uv) g = projectAgain(g, "wall");
    if (spec?.wear && !g.userData.painted) g = paintWear(g, { amount: spec.wear, seed: `${id}/${painted++}` });
    return g;
  };
  const flags = <T extends Mesh>(mesh: T, { fade, castShadow = true }: MeshOptions = {}): T => {
    if (fade) mesh.userData.fade = true;
    if (!castShadow) mesh.userData.castShadow = false;
    return mesh;
  };

  const base: KitBase = {
    rng: (seed) => rng(`${id}/${seed}`),
    part: (name, ...children) => fill(named(new Group(), "part", name), children),
    palette: (name, ...children) => fill(named(new Group(), "palette", name), children),
    pivot: (name, position, ...children) => { const g = fill(named(new Group(), "pivot", name), children); g.position.set(...position); return g; },
    hotspot(name, geometry) {
      const mesh = named(new Mesh(geometry.clone(), new MeshBasicMaterial({ name: "hotspot" })), "hotspot", name);
      for (const key of Object.keys(mesh.geometry.attributes)) if (key !== "position") mesh.geometry.deleteAttribute(key);
      return mesh;
    },
    marker(kind, name, position, direction) {
      const o = named(new Object3D(), kind, name);
      o.position.set(...position);
      if (direction) o.quaternion.setFromUnitVectors(new Vector3(0, 0, 1), new Vector3(...direction).normalize());
      return o;
    },
    mesh: (geometry, name, options) => flags(new Mesh(prepare(geometry, name), material(name)), options),
    group: (...children) => fill(new Group(), children),
    instances(geometry, name, places, options) {
      const mesh = flags(new InstancedMesh(prepare(geometry, name), material(name), places.length), options);
      places.forEach((p, i) => mesh.setMatrixAt(i, toMatrix(p)));
      return mesh;
    },
    gear() { throw new Error("kit.gear steht in (assets-src/kit/gears.ts)"); },
    bevelBox, lathe, extrude, tube, deform, text7, csg, rivets, head, chain, chainLinks, spring,
    board(w, h, d, { tone = 0.35, ...options } = {}) {
      const g = projectAgain(bevelBox(w, h, d, options), "grain", { along: options.along, offset: [boards() * 7, boards() * 5] });
      return paint(g, { tone: (boards() * 2 - 1) * tone });
    },
    row, ring, rect, circle, curve, roundCorners, place, merge, refine, uv: projectAgain,
    paintWear, paint, paintColor, noise, paintAO,
    ambient(options) { ambient = options; },
  };
  const kit = base as Kit;
  for (const extend of extensions) Object.assign(kit, extend(kit));
  return { kit, ambient: () => ambient };
}
