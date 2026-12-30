// Was sich in der Stilprobe auflöst: eine Figur ganz, ein Ausschnitt von ihr oder ein stehendes Modell. Bereitet die Netze vor,
// legt den Lauf an und stellt Krümel, Rest und ein letztes Licht dazu. Den Stand gibt die Szene vor (scenes/aufloesung.ts).
import { AdditiveBlending, Color, Group, Mesh, MeshStandardNodeMaterial, PlaneGeometry, PointLight, Quaternion, Sprite, SpriteNodeMaterial, Vector3, Vector4, type NodeMaterial, type Object3D, type PerspectiveCamera } from "three/webgpu";
import { mix, normalFlat, positionGeometry, positionLocal, smoothstep, texture3D, uniform, uv, vec3, vec4, mrt } from "three/tsl";
import { dissolving } from "../materials/dissolve.ts";
import { createDissolve, frontAt, levelAt, markDissolve, showGone, wayOf, type DissolveLook, type DissolveRun } from "../materials/dissolveState.ts";
import { lookup } from "../materials/filter.ts";
import { noiseTextures } from "../materials/noise.ts";
import { hex } from "../materials/surface.ts";
import { createCharacterRig, figureSchema, type CharacterRig } from "../world/characterRig.ts";
import { dissolveParts, eachCorner, hangingOn, limbOf, restOf, type DissolvePart } from "../world/dissolveParts.ts";
import { readFigureFiles } from "../world/worldFiles.ts";
import { loadAsset } from "./asset.ts";
import { createCrumbs, type CrumbLook } from "./dissolveCrumbs.ts";
import { PLACE, type FigureStage } from "./figureStage.ts";
import { ours } from "./scenes/figur.ts";

export type Kind = "figur" | "nah" | "modell";
export type Subject = { update(level: number, seconds: number, before: number): void; aim(camera: PerspectiveCamera): void };
type Style = { look: DissolveLook; crumbs: CrumbLook };

const DUST = { color: "#9a9186", dark: "#3b3630" };
/** Figuren zerfallen still zu Staub, Bauwerke reißen dabei mit weiten Fugen. */
const STYLES: Record<Kind, Style> = {
  figur: { look: { ...DUST, cracks: { scale: 42, ahead: 0.42 }, edge: { width: 0.05, ragged: 0.07, plates: 0.25 } }, crumbs: { count: 12000, size: [0.002, 0.007], flat: 0.8, fall: 1.1, wind: [0.05, 0.03], spread: 0.3 } },
  nah: { look: { ...DUST, cracks: { scale: 330, ahead: 0.07 }, edge: { width: 0.005, ragged: 0.012, plates: 0.3 } }, crumbs: { count: 9000, size: [0.0003, 0.0011], flat: 0.8, fall: 0.35, wind: [0.012, 0.004], spread: 0.025 } },
  modell: { look: { ...DUST, cracks: { scale: 15, ahead: 0.5 }, edge: { width: 0.03, ragged: 0.05, plates: 1 } }, crumbs: { count: 12000, size: [0.002, 0.007], flat: 0.8, fall: 1.1, wind: [0.05, 0.03], spread: 0.3 } },
};
/** Bildwinkel und Abstand der Kamera (m) */
const FOV = { figur: 22, nah: 20, modell: 24 }, FAR = { figur: 5.2, nah: 0.62, modell: 6 }, WARM = "#ffcf6b";
/** Stärke des letzten Lichts, nur Figuren haben eins */
const SHINE = { figur: 0.4, nah: 0, modell: 0 };

/** Dreht einen Knochen um eine Achse der Welt */
function turnBone(bone: Object3D | undefined, axis: Vector3, angle: number): void {
  if (!bone?.parent) return;
  const parent = bone.parent.getWorldQuaternion(new Quaternion()), back = parent.clone().invert();
  bone.quaternion.premultiply(back.multiply(new Quaternion().setFromAxisAngle(axis, angle)).multiply(parent));
  bone.updateMatrixWorld(true);
}
/** Haufen, der liegen bleibt: flach, unruhig, wächst aus dem Boden */
function heap(lights: FigureStage["figureLights"], radius: number): { object: Mesh; grow(share: number): void } {
  const material = new MeshStandardNodeMaterial({ roughness: 1, metalness: 0 }), grown = uniform(0), p = positionGeometry, r = p.xz.length().div(radius), read = (scale: number) => texture3D(noiseTextures().detail, p.mul(scale), 0), n = read(0.55), fine = read(1.7), grain = lookup(noiseTextures().detail, p.mul(46));
  material.lightsNode = lights;
  const slope = smoothstep(1, 0, r.add(n.y.sub(0.5).mul(0.7)));
  material.positionNode = positionLocal.add(vec3(0, slope.mul(0.1).add(fine.y.sub(0.5).mul(0.03).mul(slope)).mul(grown), 0));
  // Zum Rand hin nur noch einzelne Körner auf den Dielen
  material.maskNode = slope.toVarying().mul(grown.mul(1.3).min(1)).add(grain.z.sub(0.5).mul(0.75)).greaterThan(0.42);
  material.colorNode = mix(hex(0x151211), hex(0x403a35), fine.x.toVarying().mul(0.45).add(grain.y.mul(0.55)));
  material.normalNode = normalFlat;
  const object = new Mesh(new PlaneGeometry(radius * 2, radius * 2, 110, 110).rotateX(-Math.PI / 2), material);
  object.receiveShadow = true;
  return { object, grow(share) { grown.value = share; object.visible = share > 0; } };
}
/** Das letzte Licht: matt, klein, sinkt mit der Front und verlischt erst, wenn alles liegt */
function ember(color: Color, wide: number): { object: Group; set(at: Vector3, strength: number): void } {
  const glow = uniform(0), material = new SpriteNodeMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending }), r = uv().sub(0.5).length().mul(2);
  material.colorNode = vec4(uniform(color).mul(r.oneMinus().max(0).pow(2.6)).mul(glow), 1) as never;
  material.mrtNode = mrt({ normal: vec4(0), velocity: vec4(0) });
  const sprite = new Sprite(material as never), lamp = new PointLight(color, 0, wide * 7, 2), object = new Group();
  sprite.scale.setScalar(wide); object.add(sprite, lamp);
  return { object, set(at, strength) { object.position.copy(at); glow.value = strength; lamp.intensity = strength * wide * 0.5; object.visible = strength > 0.001; } };
}

type Loaded = { root: Object3D; rig?: CharacterRig };
const loadModel = async (id: string, stage: FigureStage): Promise<Loaded> => ({ root: (await loadAsset(id, stage.library)).root });
async function loadFigure(id: string, stage: FigureStage): Promise<Loaded> {
  const files = readFigureFiles();
  if (!files[id]) throw new Error(`Keine Figur „${id}“. Es gibt: ${Object.keys(files).join(", ")}`);
  const spec = figureSchema.parse(files[id]);
  if (spec.acquaintance) { const shown = await ours(id, spec, stage); shown.show("bekannt"); return shown; }
  const { root, clips } = await loadAsset(id, stage.library);
  return { root, rig: createCharacterRig(root, clips, spec) };
}
type Asked = { kind: Kind; id: string; /** Nur für `nah` */ bone: string; turn: number; clip: string; /** Zum Vergleichen: ohne jede Vorbereitung */ whole: boolean };
/** Knochen, an dem dieser hängt */
const above = (root: Object3D, bone: string): string => { const up = root.getObjectByName(bone)?.parent; if (!(up as { isBone?: boolean } | null | undefined)?.isBone) throw new Error(`Der Knochen „${bone}“ fehlt oder hängt an keinem anderen. Nimm einen weiter außen.`); return up!.name; };
/** Lauf über das ganze Ziel, `reach` ist der Weg, an dem er hält: Figuren und Modelle gehen ganz von oben, der Ausschnitt vom Ende her und nur ein Stück. */
function runFor({ kind, bone }: Asked, look: DissolveLook, root: Object3D, parts: readonly DissolvePart[]): { run: DissolveRun; reach: number } {
  let run: DissolveRun, reach = Infinity, high = -Infinity;
  if (kind === "nah") {
    const joint = restOf(root, bone), along = joint.clone().sub(restOf(root, above(root, bone))).normalize(), tip = hangingOn(root, bone, parts).reduce((far, p) => Math.max(far, p.sub(joint).dot(along)), 0);
    run = createDissolve(look, { origins: [joint.clone().addScaledVector(along, tip)] }); reach = tip + 0.025;
  } else {
    for (const part of parts) eachCorner(part, (at) => { high = Math.max(high, at.y); });
    run = Object.assign(createDissolve(look, { axis: new Vector4(0, -1, 0, high) }), kind === "figur" ? { limb: limbOf(root, high, parts) } : {});
  }
  Object.assign(run, { start: Infinity, end: 0 });
  for (const part of parts) eachCorner(part, (at) => { const way = wayOf(run, at, part.arm); run.start = Math.min(run.start, way); run.end = Math.max(run.end, way); });
  return { run, reach: Math.min(reach, run.end) };
}

/** Macht die Materialien zur Fassung zum Auflösen. `solid`: was Krümel gibt, `glow`: Farbe des letzten Lichts */
function wear(parts: readonly DissolvePart[]): { solid: DissolvePart[]; glow: Color } {
  const materialOf = ({ mesh }: DissolvePart) => mesh.material as unknown as NodeMaterial, shining = parts.find((p) => materialOf(p).name.startsWith("leuchten")), solid = parts.filter((p) => !/^(leuchten|glas)/.test(materialOf(p).name));
  for (const m of new Set(parts.map(materialOf))) dissolving(m);
  return { solid, glow: new Color((shining?.mesh.userData.color as string | undefined) ?? WARM) };
}
/** Hebt das Glied vor die Figur, damit der Ausschnitt sein Ende frei zeigt */
function raise(root: Object3D, bone: string): void {
  const side = new Vector3(1, 0, 0).applyQuaternion(root.quaternion), middle = above(root, bone);
  root.updateMatrixWorld(true);
  for (const [name, angle] of [[above(root, middle), -0.45], [middle, -1.15], [bone, 0.25]] as const) turnBone(root.getObjectByName(name), side, angle);
}
/** Spielt den Clip an und lässt Haar und Stoff zur Ruhe kommen */
function begin(rig: CharacterRig | undefined, clip: string, move: (sec: number) => void): void {
  rig?.play(clip, { fade: 0 }); rig?.settle();
  for (let i = 0; i < 90; i++) move(1 / 60);
}
const between = (from: number, to: number, x: number): number => Math.min(1, Math.max(0, (x - from) / (to - from)));

/** Blick auf das ganze Ziel */
function aimAt(camera: PerspectiveCamera, kind: Kind): void {
  camera.fov = FOV[kind]; camera.updateProjectionMatrix();
  camera.position.set(PLACE.x + 0.5, 1.3, PLACE.z + FAR[kind]); camera.lookAt(PLACE.x, 0.86, PLACE.z);
}
/** Dasselbe Ziel ohne Vorbereitung. Bei Stand 0 muss das Bild gleich sein. */
function untouched(root: Object3D, rig: CharacterRig | undefined, clip: string, { scene }: FigureStage): Subject {
  const move = (sec: number) => rig?.update(sec);
  scene.add(root); begin(rig, clip, move);
  return { update(_, seconds, before) { if (seconds > before) move(seconds - before); }, aim: (camera) => aimAt(camera, rig ? "figur" : "modell") };
}

export async function createSubject(asked: Asked, stage: FigureStage): Promise<Subject> {
  const { kind, id, bone, turn, clip, whole } = asked, close = kind === "nah", { look, crumbs: dust } = STYLES[kind];
  const { root, rig } = await (kind === "modell" ? loadModel : loadFigure)(id, stage);
  root.position.copy(PLACE); root.rotation.y = turn; root.updateMatrixWorld(true);
  if (whole) return untouched(root, rig, clip, stage);
  const { parts } = dissolveParts(root, { arms: kind === "figur" }), { solid, glow } = wear(parts), { run, reach } = runFor(asked, look, root, parts), goal = close ? levelAt(run, reach) : 1, spot = new Vector3(), heart = new Vector3(), high = run.end - run.limb.up.w;
  for (const { mesh, toRest, arm } of parts) markDissolve(mesh, run, toRest, arm);
  const canvas = document.getElementById("view") as HTMLCanvasElement, crumbs = createCrumbs(solid, run, dust, { upTo: reach, lights: stage.figureLights, floorY: close ? -9 : 0.004, pixel: () => (2 * Math.tan((FOV[kind] * Math.PI) / 360)) / canvas.clientHeight / 0.57 });
  const rest = heap(stage.figureLights, 0.44), light = ember(glow, 0.085);
  const move = (sec: number) => { rig?.update(sec); if (close) raise(root, bone); };
  rest.object.position.copy(PLACE).setY(0.012);
  stage.scene.add(root, crumbs.object, ...(close ? [] : [rest.object, light.object]));
  begin(rig, clip, move);
  if (close) root.getObjectByName(bone)?.getWorldPosition(spot);
  return {
    update(level, seconds, before) {
      run.level = level * goal; run.settled = level >= 1 ? run.settled + seconds - before : 0;
      for (const { mesh } of parts) showGone(mesh);
      if (seconds > before) move(seconds - before);
      crumbs.update(seconds, before);
      rest.grow(between(0.27, 1, level) * 0.8 + between(0, 1.5, run.settled) * 0.2);
      // Bis die Front die Brust erreicht, steckt es im Körper. Dann sinkt es mit und bleibt zuletzt im Staub.
      const top = run.end - frontAt(run).line, lit = between(0.22, 0.47, level) * (1 - between(0, 1.2, run.settled));
      light.set(heart.copy(PLACE).setY(Math.max(0.1, Math.min(high * 0.72, top < 0.6 ? top * 0.45 - 0.03 : top - 0.015))), lit * SHINE[kind]);
    },
    aim(camera) {
      if (!close) { aimAt(camera, kind); return; }
      camera.fov = FOV.nah; camera.updateProjectionMatrix();
      camera.position.copy(spot).add(new Vector3(bone.endsWith("_l") ? -0.36 : 0.36, 0.13, 0.95).normalize().multiplyScalar(FAR.nah)); camera.lookAt(spot.x, spot.y - 0.02, spot.z + 0.02);
    },
  };
}
