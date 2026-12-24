// Materialien der Lastszene: prozedurale TSL-Muster mit ähnlicher Last wie die spätere Bibliothek (src/materials).
// Jedes Material mischt zwei bis drei Rauschfrequenzen im Weltraum, ohne Texturen.
import { DoubleSide, MeshPhysicalNodeMaterial, MeshStandardNodeMaterial, type Node } from "three/webgpu";
import { color, float, fract, floor, mix, mx_noise_float, mx_worley_noise_float, normalWorldGeometry, positionLocal, positionWorld, smoothstep, vec2, vec3 } from "three/tsl";

import { createLibrary } from "../materials/library.ts";
import { reflectiveMrt } from "../render/pipeline.ts";

type Look = { base: number; second: number; metalness: number; roughness: number; scale: number };

/** Oberfläche mit Flecken, feinem Rauschen und blanken Stellen. */
function worn({ base, second, metalness, roughness, scale }: Look): MeshStandardNodeMaterial {
  const m = new MeshStandardNodeMaterial();
  const p = positionLocal.mul(scale);
  const large = mx_noise_float(p).mul(0.5).add(0.5);
  const fine = mx_noise_float(p.mul(7.3)).mul(0.5).add(0.5);
  const dirt = smoothstep(0.45, 0.75, large.mul(0.7).add(fine.mul(0.3)));
  m.colorNode = mix(color(base), color(second), dirt);
  m.roughnessNode = float(roughness).add(fine.sub(0.5).mul(0.25)).add(dirt.mul(0.2)).clamp(0.05, 1);
  m.metalnessNode = float(metalness).mul(dirt.mul(0.4).oneMinus());
  return m;
}

/** Ziegel im Verband auf der Ebene, die `uv` vorgibt (Meter). */
function brick(uv: Node<"vec2">): MeshStandardNodeMaterial {
  const m = new MeshStandardNodeMaterial();
  const grid = uv.div(vec2(0.26, 0.085));
  const row = floor(grid.y);
  const cell = vec2(grid.x.add(row.mod(2).mul(0.5)), grid.y);
  const local = fract(cell), id = floor(cell);
  const mortar = smoothstep(0, 0.06, local.x).mul(smoothstep(0, 0.14, local.y)).mul(smoothstep(0, 0.06, local.x.oneMinus())).mul(smoothstep(0, 0.14, local.y.oneMinus()));
  const tone = mx_noise_float(id.mul(1.7)).mul(0.5).add(0.5);
  const grain = mx_noise_float(vec3(uv.mul(34), 0)).mul(0.5).add(0.5);
  m.colorNode = mix(color(0x3a2426), mix(color(0x8a4a3c), color(0xb8714e), tone), mortar).mul(grain.mul(0.4).add(0.75));
  m.roughnessNode = float(0.92).sub(grain.mul(0.15));
  return m;
}

function wood(uv: Node<"vec2">, dark: number, light: number): MeshStandardNodeMaterial {
  const m = new MeshStandardNodeMaterial();
  const board = floor(uv.x.div(0.22));
  const p = vec3(uv.x.mul(18), uv.y.mul(1.4), board.mul(3.1));
  const grain = mx_noise_float(p.add(mx_noise_float(p.mul(0.35)).mul(2))).mul(0.5).add(0.5);
  const gap = smoothstep(0, 0.03, fract(uv.x.div(0.22))).mul(smoothstep(0, 0.03, fract(uv.x.div(0.22)).oneMinus()));
  m.colorNode = mix(color(dark), color(light), grain).mul(gap.mul(0.8).add(0.2));
  m.roughnessNode = float(0.72).add(grain.mul(0.2));
  return m;
}

export function createMaterials() {
  const floorUv = vec2(positionWorld.x, positionWorld.z);
  const wallUv = mix(vec2(positionWorld.x, positionWorld.y), vec2(positionWorld.z, positionWorld.y), normalWorldGeometry.x.abs().step(0.5));
  const glass = new MeshPhysicalNodeMaterial({ color: 0xbfe0d0, roughness: 0.06, transparent: true, opacity: 0.35, side: DoubleSide });
  const glow = new MeshStandardNodeMaterial({ color: 0x100804 });
  glow.emissiveNode = color(0xff9a3c).mul(mx_worley_noise_float(positionLocal.mul(9)).oneMinus().mul(3).add(2.5));
  const sky = new MeshStandardNodeMaterial({ color: 0x000000 });
  sky.emissiveNode = mix(color(0xf29a5e), color(0xffe2a6), smoothstep(1.2, 3.2, positionWorld.y)).mul(2.2);
  const oil = new MeshStandardNodeMaterial({ color: 0x0a0708, roughness: 0.12, metalness: 0.2, envMapIntensity: 0.35 });
  oil.mrtNode = reflectiveMrt();
  return {
    brick: brick(wallUv), floor: wood(floorUv, 0x2a171b, 0x6d4136), beam: wood(positionLocal.xy.add(positionLocal.z), 0x24151a, 0x5a3630),
    brass: worn({ base: 0xc8923e, second: 0x5a3a1e, metalness: 1, roughness: 0.28, scale: 3 }),
    copper: worn({ base: 0xb8623a, second: 0x3f5a4a, metalness: 1, roughness: 0.32, scale: 2.4 }),
    iron: worn({ base: 0x4a4246, second: 0x6a3a26, metalness: 0.9, roughness: 0.5, scale: 2 }),
    steel: worn({ base: 0x8a8488, second: 0x4a4044, metalness: 1, roughness: 0.35, scale: 5 }),
    paint: worn({ base: 0x3c5a52, second: 0x2a2a28, metalness: 0.1, roughness: 0.45, scale: 1.6 }),
    leather: worn({ base: 0x5a2f28, second: 0x2c1618, metalness: 0, roughness: 0.7, scale: 6 }),
    glass, glow, sky, oil,
  };
}

export type Materials = ReturnType<typeof createMaterials>;
export type MaterialKey = keyof Materials;

/** Figur: fast schwarz, Lichtsaum am Rand (Artstyle). Nimmt Position und Skelett aus dem Mesh. */
export function figureMaterial(): MeshStandardNodeMaterial {
  const m = new MeshStandardNodeMaterial({ color: 0x120b10, roughness: 0.75 });
  m.colorNode = color(0x150d12).mul(mx_noise_float(positionLocal.mul(40)).mul(0.25).add(1));
  return m;
}

/** Dieselben Flächen mit der echten Bibliothek (`lib=1`). Himmel und Figuren bleiben. */
export function libraryMaterials(): Partial<Materials> {
  const { get } = createLibrary(), as = (name: Parameters<typeof get>[0]) => get(name) as never;
  return {
    brick: as("ziegel"), floor: as("dielen"), beam: as("holz-dunkel"), brass: as("messing"), copper: as("kupfer"), iron: as("gusseisen"), steel: as("stahl-blank"),
    paint: as("nietenstahl"), leather: as("leder"), glass: as("glas"), glow: as("leuchten-glut"),
  };
}
