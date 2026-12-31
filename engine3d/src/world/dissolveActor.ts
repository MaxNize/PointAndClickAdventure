// Löst Figuren auf (FA-E-77, FA-E-91). Wer im Raum einen Eintrag hat, bekommt beim Aufbau Zwillinge seiner Netze: dieselben Ecken, dasselbe
// Skelett, die Fassung zum Auflösen, schon nach Arm und Rumpf geteilt. Bis es losgeht, sind sie ausgeblendet, und das Aufwärmen findet
// an ihnen die Programme. Der Beginn legt deshalb nur Schalter um: Das Netz kommt auf keine Ebene, sein Zwilling hängt darunter und
// folgt so weiter seiner Sichtbarkeit (Aussehen, Bekanntschaft). Den Stand rechnet dissolves.ts, wer wie lange bleibt, sagt `keep`.
import { Layers, Mesh, SkinnedMesh, Vector3, Vector4, type Bone, type Material, type Matrix4, type Object3D } from "three/webgpu";
import { PLAYER } from "@engine/core/runtime/runtime.ts";
import type { GameState } from "@engine/core/runtime/state.ts";
import { createDissolve, levelAt, markDissolve, showGone, wayOf, type DissolveRun } from "../materials/dissolveState.ts";
import { isMaterialName, type MaterialName } from "../materials/names.ts";
import type { Body, Entry } from "./actorTypes.ts";
import { actorState } from "./clips.ts";
import { dissolveParts, eachCorner, limbOf, restOf, type DissolvePart } from "./dissolveParts.ts";
import type { DissolveDef, DissolveStuff } from "./dissolveSchema.ts";
import type { DustBody, Shown } from "./dissolves.ts";
import type { Stage } from "./stageTypes.ts";

const NOWHERE = new Layers();
NOWHERE.mask = 0;
/** Zwillinge zum Vorwärmen (figureSnow.ts). Sie zeichnet nie jemand, und wer Schnee trägt, heißt am Material so. */
const SNOW = "-schnee";
const nameOf = ({ material }: Mesh): string => { const { name } = material as Material; return name.endsWith(SNOW) && !isMaterialName(name) ? name.slice(0, -SNOW.length) : name; };

export type Surfaces = { /** Fassung zum Auflösen */ material(name: MaterialName): Material; /** Hängt neue Netze an ihre Lichter */ prepare(mesh: Mesh): void };
export type ActorWear = { /** Woraus Staub wird. Fehlt ohne Effekt. */ readonly body?: DustBody; show(now: Shown): void; /** Wieder die Netze der Figur, bis zum nächsten `show` */ rest(): void; undo(): void };

/** Netz ohne eigenes Skelett in Bindehaltung, etwa ein Augenpunkt am Kopf. Die Figur kann beim Einrichten schon in einer Haltung stehen. */
function bindOf(mesh: Mesh, bones: ReadonlyMap<Object3D, Matrix4>): Matrix4 | undefined {
  for (let o: Object3D | null = mesh; o; o = o.parent) { const bind = bones.get(o); if (bind) return bind.clone().multiply(o.matrixWorld.clone().invert()).multiply(mesh.matrixWorld); }
  return undefined;
}
function bindsIn(root: Object3D): Map<Object3D, Matrix4> {
  const binds = new Map<Object3D, Matrix4>();
  root.traverse((o) => (o as SkinnedMesh).skeleton?.bones.forEach((bone: Bone, i: number) => { if (!binds.has(bone)) binds.set(bone, (o as SkinnedMesh).skeleton.boneInverses[i]!.clone().invert()); }));
  return binds;
}

/** Angaben, die sich zur Laufzeit ändern (Glut, Bekanntschaft), liest der Zwilling am Netz mit. Eigen sind nur Nummer und Stand der Auflösung. */
const readingFrom = (mesh: Object3D): Record<string, unknown> => Object.create(mesh.userData) as Record<string, unknown>;
function twinOf(mesh: Mesh, material: Material): Mesh {
  const { geometry, castShadow, receiveShadow, frustumCulled, renderOrder } = mesh, skin = mesh as SkinnedMesh, twin = skin.isSkinnedMesh ? new SkinnedMesh(geometry, material) : new Mesh(geometry, material);
  Object.assign(twin, { name: `${mesh.name}-aufloesen`, visible: false, castShadow, receiveShadow, frustumCulled, renderOrder });
  if (skin.isSkinnedMesh) { (twin as SkinnedMesh).bind(skin.skeleton, skin.bindMatrix); Object.assign(twin, { boundingBox: skin.boundingBox, boundingSphere: skin.boundingSphere }); }
  if (mesh.morphTargetInfluences) Object.assign(twin, { morphTargetInfluences: mesh.morphTargetInfluences, morphTargetDictionary: mesh.morphTargetDictionary });
  mesh.add(twin);
  return twin;
}

/** Arme gehen von der Hand zur Schulter, aber nur beim Weg von oben. Wer keine hat, geht ganz von oben. */
function limbIn(root: Object3D, high: number, parts: readonly DissolvePart[]): DissolveRun["limb"] | undefined {
  try { return parts.some((p) => p.arm) ? limbOf(root, high, parts) : undefined; } catch { return undefined; }
}
/** Lauf über die ganze Figur. `undefined`, wenn sie keins der Gelenke hat. */
function runOver(root: Object3D, { from }: DissolveDef, look: DissolveStuff, parts: readonly DissolvePart[], bones: ReadonlyMap<Object3D, Matrix4>): { run: DissolveRun; arms: boolean } | undefined {
  let high = 0, limb: DissolveRun["limb"] | undefined;
  for (const part of parts) eachCorner(part, ({ y }) => { high = Math.max(high, y); });
  const origins = typeof from === "string" ? [] : from.filter((name) => [...bones.keys()].some((b) => b.name === name)).map((name) => restOf(root, name));
  if (typeof from !== "string" && !origins.length) return undefined;
  if (from === "oben") limb = limbIn(root, high, parts);
  const run = createDissolve(look, origins.length ? { origins } : { axis: from === "oben" ? new Vector4(0, -1, 0, high) : new Vector4(0, 1, 0, 0) });
  if (limb) Object.assign(run, { limb });
  let start = Infinity, end = -Infinity;
  for (const part of parts) eachCorner(part, (at) => { const way = wayOf(run, at, part.arm && limb !== undefined); start = Math.min(start, way); end = Math.max(end, way); });
  return { run: Object.assign(run, { start, end }), arms: limb !== undefined };
}

type Stiff = { mesh: Mesh; /** Ab diesem Stand fehlt es */ until: number };
/** Was keine Fassung hat, etwa eine Flüssigkeit, geht im Ganzen, sobald die Front seine Mitte erreicht: Sonst schwebte es allein in der Luft. */
function stiffIn(root: Object3D, mesh: Mesh, run: DissolveRun): Stiff {
  const [part] = dissolveParts(root, { of: [mesh] }).parts, middle = new Vector3();
  let count = 0;
  eachCorner(part!, (at) => { middle.add(at); count++; });
  return { mesh, until: levelAt(run, wayOf(run, middle.divideScalar(Math.max(1, count)))) };
}

/** Netze der Figur, auch ausgeblendete: Ihr Aussehen kann mitten im Lauf wechseln. Klickkörper zeichnet niemand. */
function meshesOf(root: Object3D): { own: Mesh[]; other: Mesh[] } {
  const own: Mesh[] = [], other: Mesh[] = [];
  root.traverse((o) => {
    const mesh = o as Mesh;
    if (!mesh.isMesh || mesh.userData.target !== undefined || mesh.name.endsWith(SNOW)) return;
    (!Array.isArray(mesh.material) && mesh.userData.liquid === undefined && isMaterialName(nameOf(mesh)) ? own : other).push(mesh);
  });
  return { own, other };
}

/** Echte Ebenen je Netz, und wer es gerade versteckt: Die Spielfigur kann in zwei Räumen zugleich einen Eintrag haben. */
const hidden = new WeakMap<Mesh, { own: Layers; by: Set<object> }>();
/** Nimmt Netze von allen Ebenen und gibt sie ihnen wieder, sobald sie niemand mehr versteckt. Ihre Kinder zeichnet three weiter. */
function createHiding(): (mesh: Mesh, on: boolean) => void {
  const me = {};
  return (mesh, on) => {
    const held = hidden.get(mesh);
    if (on === (held?.by.has(me) ?? false)) return;
    if (!held) { hidden.set(mesh, { own: mesh.layers, by: new Set([me]) }); mesh.layers = NOWHERE; return; }
    if (on) held.by.add(me); else held.by.delete(me);
    if (!held.by.size) { mesh.layers = held.own; hidden.delete(mesh); }
  };
}
/** Ohne Effekt: Die Figur bleibt stehen und ist am Ende weg. */
function withoutFront(meshes: readonly Mesh[]): ActorWear {
  const hide = createHiding(), show = ({ level }: Pick<Shown, "level">) => { for (const mesh of meshes) hide(mesh, level >= 1); }, rest = () => show({ level: 0 });
  return { show, rest, undo: rest };
}

/** Was lose in der Hand liegt (`prop_r`), zerfällt nicht mit: Es ist weg, sobald es losgeht, samt Verschluss und Inhalt. Sonst hinge es noch da, wenn die Hand schon fehlt. */
function handEmptier(root: Object3D): (empty: boolean) => void {
  const prop = root.getObjectByName("prop_r"), own = prop?.scale.clone();
  let empty = false;
  return (now) => { if (!prop || now === empty) return; empty = now; if (now) prop.scale.setScalar(1e-4); else prop.scale.copy(own!); };
}

/** Nach allem aufrufen, was der Figur noch Netze oder Materialien gibt. Ein Graukasten hat keins der Bibliothek und verschwindet am Ende ohne Effekt. */
export function* dressActor(root: Object3D, def: DissolveDef, look: DissolveStuff | undefined, { material, prepare }: Surfaces): Generator<string, ActorWear> {
  const { own, other } = meshesOf(root), missing = (what: string) => { console.warn(`dissolve.${what}: „${def.actor}“ verschwindet ohne Effekt`); return withoutFront([...own, ...other]); };
  if (!look) return missing("look-unknown");
  if (!own.length) return withoutFront(other);
  const bones = bindsIn(root), twins = own.map((mesh) => ({ mesh, twin: twinOf(mesh, material(nameOf(mesh) as MaterialName)) })), source = new Map<Object3D, Mesh>(twins.map(({ mesh, twin }) => [twin, mesh]));
  root.updateWorldMatrix(true, true);
  const split = dissolveParts(root, { arms: def.from === "oben", of: twins.map(({ twin }) => twin) }), parts = split.parts.map((part) => ((part.mesh as SkinnedMesh).isSkinnedMesh ? part : { ...part, toRest: bindOf(part.mesh, bones) ?? part.toRest }));
  const drop = () => {
    split.undo();
    for (const { mesh } of parts) mesh.dispatchEvent({ type: "dispose" } as never); // three gibt nur dabei her, was es je Netz hält
    for (const { twin } of twins) twin.removeFromParent();
  };
  const made = runOver(root, def, look, parts, bones);
  if (!made) { drop(); return missing("origin-missing"); }
  const { run, arms } = made, undos = parts.map(({ mesh, toRest, arm }) => { mesh.userData = readingFrom(source.get(mesh) ?? source.get(mesh.parent!)!); prepare(mesh); return markDissolve(mesh, run, toRest, arm && arms); });
  const stiff = other.map((mesh) => stiffIn(root, mesh, run)), hide = createHiding(), emptyHand = handEmptier(root);
  const show = ({ level, fade, settled }: Shown) => {
    const on = level > 0 || fade < 1;
    Object.assign(run, { level, fade, settled });
    emptyHand(on);
    for (const { mesh, twin } of twins) { hide(mesh, on); twin.visible = on && level < 1; }
    for (const { mesh, until } of stiff) hide(mesh, level > 0 && (level >= 1 || level >= until));
    for (const { mesh } of parts) showGone(mesh);
  };
  const rest = () => show({ level: 0, fade: 1, settled: 0 });
  const undo = () => { rest(); for (const back of undos.splice(0)) back(); drop(); };
  let ready = false;
  // Bricht der Aufbau hier ab, kennt noch niemand `undo`.
  try { yield "Auflösen"; ready = true; } finally { if (!ready) undo(); }
  return { body: { root, run, parts }, show, rest, undo };
}

export type ActorDissolves = {
  /** Richtet ein, wer in diesem Raum einen Eintrag hat. `players`: alle Körper der Spielfigur */
  entering(room: string, entries: readonly Entry[], players: Iterable<Body>): Generator<string, void>;
  /** Vor dem Freigeben der Figuren */
  leave(room: string): void;
  /** Soll die Figur zu sehen sein? `on`: Das sagt der Kern. Hält sie fest, solange sie sich noch auflöst. */
  keep(e: Entry, on: boolean, state: GameState): boolean;
  /** Die Spielfigur ist in jedem Raum dieselbe: Was sie in einem auflöst, gilt nicht im nächsten. */
  settle(): void;
};
/** Solange die Figur zerfällt, stellt sie niemand um: Für den Kern gilt mit dem Flag schon ihr nächster Platz. */
export function freezable<E extends Entry>(e: E): E {
  const { place } = e;
  e.place = (...to) => { if (!e.frozen) place(...to); };
  return e;
}
const nameIn = ({ key }: Entry): string => key.replace(/^figur-/, "");

export function createActorDissolves(stage: Pick<Stage, "rooms" | "library" | "prepare" | "marks">, refresh: () => void): ActorDissolves {
  const standing = new Map<string, { undos: (() => void)[]; player: ActorWear[] }>(), surfaces: Surfaces = { material: (name) => stage.library("shared").dissolving(name), prepare: (mesh) => stage.prepare(mesh, "shared") };
  return {
    *entering(id, entries, players) {
      const dissolves = stage.rooms.get(id)?.dissolves;
      if (!dissolves?.figures.size) return;
      const undos = [dissolves.onGone(refresh)], player: ActorWear[] = [], rootsOf = (actor: string) => (actor === PLAYER ? [...players].map((b) => b.model.root) : entries.flatMap((e) => (e.room === id && nameIn(e) === actor ? [e.root] : [])));
      standing.set(id, { undos, player });
      for (const [actor, { def, look, wear }] of dissolves.figures) for (const root of rootsOf(actor)) {
        const worn = yield* dressActor(root, def, look, surfaces);
        undos.push(wear(worn.show, worn.body), worn.undo);
        if (actor === PLAYER) player.push(worn);
      }
    },
    leave(id) { for (const undo of standing.get(id)?.undos ?? []) undo(); standing.delete(id); },
    keep(e, on, state) {
      const { dissolves, group: { visible } } = stage.rooms.get(e.room!)!, id = nameIn(e);
      if (!dissolves.figures.has(id)) return visible && on;
      // Wen das Bild davor nicht zeigte, der taucht nicht auf. Ist nur kurz ein anderer Raum zu sehen (previews.ts), zählt der Stand davor.
      const was = e.paused ?? e.root.visible, frozen = !on && was && dissolves.holds(id, actorState(state, stage.marks.names)), stays = on || frozen;
      e.frozen = frozen;
      e.paused = visible ? undefined : was && stays;
      return visible && stays;
    },
    settle() { for (const [id, { player }] of standing) if (!stage.rooms.get(id)?.group.visible) for (const worn of player) worn.rest(); },
  };
}
