// Wie bekannt eine Figur ist, zur Laufzeit: Augenpunkte, Seelenlicht und der Wandel von Stufe zu Stufe. Alles entsteht beim
// Laden, der Wandel ändert nur Zahlen und Sichtbarkeit. Das Aussehen steht in world3d/figurenlook, der Shader in night.ts.
import { BufferAttribute, MathUtils, Mesh, MeshBasicMaterial, SkinnedMesh, SphereGeometry, Vector3, type BufferGeometry, type Object3D } from "three/webgpu";
import { MATERIAL_PREFIX } from "../materials/names.ts";
import { fabricFor, PLAIN_FABRIC } from "../materials/fabrics.ts";
import type { FigureNight } from "../materials/night.ts";
import { fullName } from "./assets.ts";
import { createBlink } from "./blink.ts";
import { carried, eyeLight, rich } from "./figureLight.ts";
import type { FigureLook, Look } from "./figureLook.ts";
import type { Acquaintance, NightLook } from "./nightLook.ts";
import { createSoulTint, soulLook } from "./soulTint.ts";

export type Known = {
  /** 0 fremd, 1 angesprochen, 2 gut bekannt. Ohne `snap` läuft der Wandel, Schritt für Schritt. */
  set(stage: number, options?: { snap?: boolean }): void;
  readonly known: number;
  /** Leuchtfarbe und Glanz der Augen, die gerade gelten (`soulOf`, `glintOf`). Ohne `snap` laufen beide weich hin. */
  tint(soul: string, options?: { snap?: boolean; glint?: number }): void;
  /** Farbe ihrer Sprechblase, wenn sie von `textColor` abweicht (soulTint.ts) */ readonly text: string | undefined;
  /** So hoch (m) ragt sie gerade auf, im Sitzen weniger. Danach richtet sich das Licht auf ihrer Kleidung. */
  tall(height: number): void;
  /** Farbig oder dunkel. Die Stufen sieht man nur dunkel. */
  dress(look: Look): void;
  /** Einmal je Bild, nachdem die Figur steht */
  update(dtSec: number): void;
};

type Face = { points: [Vector3, Vector3]; width: number; /** Etwas verdeckt die Augen, etwa ein Mützenschirm */ covered: boolean };
/** Blick von schräg oben, unter dem die Augen frei sein müssen (Tangens von 25°): So sieht man Köpfe, die sich neigen. */
const ABOVE = 0.47, COVER = 0.03, /** Dreiecke, die so weit (m) neben dem Strahl liegen, trifft er auch mit Rundungsfehlern nicht. */ SLACK = 1e-4;
/** Gesicht je Form, Figuren gibt es mehrfach (Kolben steht in jedem Raum). Lage im Raum des Kopfs. */
const faces = new WeakMap<BufferGeometry, Face>();
const materialOf = (o: Object3D) => ((o as Mesh).material as { name: string }).name.replace(MATERIAL_PREFIX, "");

/**
 * Augenpunkte aus dem Kopf der Figur: Höhe vom Blick (`anchor:blick`), Abstand aus der Kopfbreite, Tiefe von der Oberfläche
 * davor. Liegen die Augen unter etwas verborgen, sitzen die Punkte darauf, denn Fremde haben alle dasselbe Gesicht.
 */
function faceOf(root: Object3D, head: Object3D, blick: Vector3, spacing: number): Face {
  const meshes: SkinnedMesh[] = [];
  root.traverse((o) => { if ((o as SkinnedMesh).isSkinnedMesh) meshes.push(o as SkinnedMesh); });
  const key = meshes[0]?.geometry, cached = key && faces.get(key);
  if (cached) return cached;
  const all: { at: Vector3[]; index: ArrayLike<number> }[] = [];
  let width = 0;
  for (const m of meshes) {
    const bone = m.skeleton.bones.indexOf(head as never), { skinIndex, skinWeight, position } = m.geometry.attributes as Record<string, BufferAttribute>;
    if (bone < 0 || !skinIndex || !skinWeight || !position) continue;
    const at: Vector3[] = [];
    for (let i = 0; i < position.count; i++) {
      let share = 0;
      for (let k = 0; k < 4; k++) if (skinIndex.getComponent(i, k) === bone) share += skinWeight.getComponent(i, k);
      if (share < 0.5) continue;
      const v = (at[i] = root.worldToLocal(m.getVertexPosition(i, new Vector3()).applyMatrix4(m.matrixWorld)));
      if (Math.abs(v.y - blick.y) < 0.03 && v.z > blick.z * 0.3) width = Math.max(width, 2 * Math.abs(v.x));
    }
    all.push({ at, index: m.geometry.index?.array ?? Uint32Array.from({ length: position.count }, (_, i) => i) });
  }
  const triangles: Vector3[] = []; // Nur die am Kopf, je drei Ecken: `front` geht viermal darüber.
  for (const { at, index } of all) for (let i = 0; i + 2 < index.length; i += 3) { const a = at[index[i]!], b = at[index[i + 1]!], c = at[index[i + 2]!]; if (a && b && c) triangles.push(a, b, c); }
  /** Vorderste Stelle auf dem Strahl durch die Augenhöhe, der von vorn (`rise` 0) oder von schräg oben kommt */
  const front = (x: number, rise = 0, from = 0) => {
    let z = -Infinity;
    const high = (v: Vector3) => v.y - (v.z - from) * rise;
    for (let i = 0; i < triangles.length; i += 3) {
      const a = triangles[i]!, b = triangles[i + 1]!, c = triangles[i + 2]!; if (Math.min(a.x, b.x, c.x) > x + SLACK || Math.max(a.x, b.x, c.x) < x - SLACK) continue;
      const ay = high(a), by = high(b), cy = high(c), area = (b.x - a.x) * (cy - ay) - (c.x - a.x) * (by - ay);
      if (Math.abs(area) < 1e-10) continue;
      const v = ((x - a.x) * (cy - ay) - (c.x - a.x) * (blick.y - ay)) / area, w = ((b.x - a.x) * (blick.y - ay) - (x - a.x) * (by - ay)) / area;
      if (v >= 0 && w >= 0 && v + w <= 1) z = Math.max(z, a.z + v * (b.z - a.z) + w * (c.z - a.z));
    }
    return Number.isFinite(z) ? z : blick.z;
  };
  const xs = [(-width * spacing) / 2, (width * spacing) / 2] as const, near = xs.map((x) => front(x)), over = xs.map((x, i) => front(x, ABOVE, near[i])), covered = over.some((z, i) => z > near[i]! + COVER);
  const at = (i: 0 | 1) => { const z = covered ? over[i]! : near[i]!; return head.worldToLocal(root.localToWorld(new Vector3(xs[i], blick.y + (z - near[i]!) * ABOVE, z))); };
  const face: Face = { width, covered, points: [at(0), at(1)] };
  if (key) faces.set(key, face);
  return face;
}

/** Liegt ein Teil des Netzes an einem der Punkte (4 cm)? */
function holds(mesh: SkinnedMesh, points: readonly Vector3[]): boolean {
  const { count } = mesh.geometry.getAttribute("position") ?? { count: 0 }, v = new Vector3();
  for (let i = 0; i < count; i += 3) { mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld); if (points.some((p) => p.distanceTo(v) < 0.04)) return true; }
  return false;
}

/** Bei dieser Strecke des Wandels leuchten Augen und Abzeichen voll. Die Punkte der Fremden sind dann darin aufgegangen. */
const LIT = 0.3;
/** Bis hierhin schließen sich Punkte, die in eigenen Augenlichtern aufgehen, wie bei einem Lidschlag. Danach gehen die eigenen auf. */
const BLINK = 0.07;

/** Nennt ein Netz eine Stofffamilie (`extras.stoff`), trägt die ganze Figur den neuen Stoff. `plain`: Angabe für Netze, die erst hier entstehen */
function clothe(meshes: readonly Mesh[]): { fresh: boolean; plain: { fabric?: object } } {
  if (!meshes.some((m) => m.userData.stoff !== undefined)) return { fresh: false, plain: {} };
  for (const { name, userData, material } of meshes) userData.fabric = fabricFor(userData.stoff as string | undefined, name, name.replace(/-dunkel$/, ""), (material as { name: string }).name.replace(MATERIAL_PREFIX, ""), userData.dark as string | undefined) ?? PLAIN_FABRIC;
  return { fresh: true, plain: { fabric: PLAIN_FABRIC } };
}

/** Vor `stage.prepare` und nach `createFigureLook` aufrufen: Neue Netze tragen Platzhalter wie in der GLB. */
export function createKnown(root: Object3D, { soul, keep = [] }: Acquaintance, { wave, eyes, flash, tones }: NightLook, { height, look, textColor, watched = () => true }: { height: number; /** Eigene Farbe ihrer Sprechblase */ textColor?: string | undefined; look?: FigureLook | undefined; /** Ist dieser Ort im Bild? Der Wandel wartet, bis man das Gesicht sieht. */ watched?: ((at: Vector3) => boolean) | undefined }): Known {
  root.updateWorldMatrix(true, true);
  let head: Object3D | undefined, blick: Object3D | undefined;
  root.traverse((o) => { if (o.name === "head") head = o; if (fullName(o) === "anchor:blick") blick = o; });
  const { color, material: glowing, extras } = soulLook(soul);
  const night: FigureNight = { known: 2, soul: rich(color), hold: soul.startsWith("#"), eyes: [new Vector3(0, -999, 0), new Vector3(0, -999, 0)], height };
  // Was mit der Seele leuchtet. Bei Fremden steht an seiner Stelle dieselbe Form im dunklen Ton der Figur.
  const lights: { mesh: Mesh; veil: Mesh; full: number; glow: number | undefined; allowed: boolean }[] = [];
  const meshes: Mesh[] = [];
  root.traverse((o) => { if ((o as Mesh).isMesh && !o.name.startsWith("hotspot:")) meshes.push(o as Mesh); });
  const { fresh, plain } = clothe(meshes);
  for (const mesh of meshes) {
    const material = materialOf(mesh), name = mesh.name.replace(/-dunkel$/, "");
    mesh.userData.figure = night;
    mesh.userData.tone = tones[mesh.name] ?? tones[name] ?? tones[material] ?? tones[mesh.userData.dark as string] ?? tones.figur;
    if (!material.startsWith("leuchten-") || keep.includes(name)) continue;
    const { geometry, skeleton, bindMatrix } = mesh as SkinnedMesh, veil = new SkinnedMesh(geometry, new MeshBasicMaterial({ name: `${MATERIAL_PREFIX}figur` }));
    veil.name = `${mesh.name}-fremd`;
    veil.userData = { figure: night, tone: tones.figur, castShadow: false, ...plain };
    veil.bind(skeleton, bindMatrix);
    veil.frustumCulled = mesh.frustumCulled;
    veil.visible = false;
    mesh.parent!.add(veil);
    const glow = mesh.userData.glow as number | undefined;
    lights.push({ mesh, veil, glow, full: glow ?? 1, allowed: mesh.visible });
  }

  const carry = carried(root, night, fresh), blink = createBlink(root, lights.map(({ mesh }) => mesh as SkinnedMesh), fresh);
  let covered = false;
  const points: Mesh[] = [], lamps: Vector3[] = [];
  if (head && blick) {
    const face = faceOf(root, head, root.worldToLocal(blick.getWorldPosition(new Vector3())), eyes.spacing), ball = new SphereGeometry((face.width * eyes.size) / 2, 14, 10);
    ball.setAttribute("color", new BufferAttribute(new Float32Array(ball.attributes.position!.count * 4).fill(1), 4));
    covered = face.covered;
    for (const at of face.points) {
      const point = new Mesh(ball, new MeshBasicMaterial({ name: `${MATERIAL_PREFIX}${glowing}` }));
      point.name = "augenpunkt";
      point.userData = { castShadow: false, glow: 0, ...extras, ...plain };
      point.position.copy(at);
      // Das Licht sitzt etwas vor dem Gesicht, sonst streifte es nur
      lamps.push(head.worldToLocal(root.localToWorld(root.worldToLocal(head.localToWorld(at.clone())).add(new Vector3(0, 0, 0.035)))));
      head.add(point);
      points.push(point);
    }
  }

  // Wer eigene Augenlichter oder eine Brille hat, dessen Punkte gehen darin auf. Wessen Augen verdeckt sind, bei dem erlöschen
  // sie. Bei allen anderen bleiben sie und leuchten voll.
  const spots = points.map((p) => p.getWorldPosition(new Vector3())), own = points.length > 0 ? lights.flatMap(({ mesh }) => (holds(mesh as SkinnedMesh, spots) ? [mesh] : [])) : [], merge = covered || own.length > 0;

  const tint = createSoulTint(soul, [...lights.map(({ mesh }) => mesh), ...points], textColor, [...own, ...points]), shine = eyeLight(root, night, fresh, tint.light);
  let target = 2, wait = 0, time = 0, dark = false;
  const show = (dt = 0) => {
    carry();
    const { known } = night, hidden = dark && known <= 0, lit = MathUtils.smoothstep(known, merge ? BLINK : 0, LIT), shut = MathUtils.smoothstep(known, 0, BLINK), flare = 1 + flash * Math.sin(Math.PI * MathUtils.clamp(known / 0.8, 0, 1)) ** 2;
    shine(dt, merge ? lit : 0);
    for (const l of lights) {
      l.mesh.visible = l.allowed && !hidden;
      l.veil.visible = l.allowed && hidden;
      if (dark) l.mesh.userData.glow = l.full * lit * flare; else if (l.glow === undefined) delete l.mesh.userData.glow; else l.mesh.userData.glow = l.glow;
    }
    const breath = 1 - eyes.breath.depth * (0.5 + 0.5 * Math.sin((2 * Math.PI * time) / eyes.breath.seconds));
    points.forEach((p, i) => {
      p.visible = dark && (shut < 1 || !merge);
      p.scale.setScalar(merge ? Math.max(1e-3, 1 - shut) : 1);
      p.userData.glow = MathUtils.lerp(eyes.glow * breath, 1, lit) * flare;
      night.eyes[i]!.copy(lamps[i]!).applyMatrix4(p.parent!.matrixWorld);
    });
  };
  return {
    get known() { return night.known; }, get text() { return tint.text; },
    tint(next, { snap, glint } = {}) { tint.to(next, snap, glint); },
    tall(height) { night.height = height; },
    set(stage, { snap = false } = {}) {
      if (snap) { night.known = target = stage; wait = 0; show(); return; }
      if (stage === target) return;
      if (night.known === target) wait = wave.delay;
      target = stage;
    },
    dress(next) {
      dark = next === "dunkel";
      for (const l of lights) l.mesh.visible = true;
      look?.set(next);
      for (const l of lights) l.allowed = l.mesh.visible;
      show();
    },
    update(dt) {
      time += dt; tint.update(dt);
      blink(dark, night.known > 0);
      if (night.known !== target && watched(night.eyes[0])) {
        wait -= dt;
        // Rückwärts geht es auch: Später soll sich Vita durch die Splitter fremd werden können
        const up = target > night.known, step = dt / wave.seconds[(up ? night.known : night.known - 1e-6) < 1 ? 0 : 1];
        if (wait <= 0) night.known = up ? Math.min(target, night.known + step) : Math.max(target, night.known - step);
      }
      show(dt);
    },
  };
}
