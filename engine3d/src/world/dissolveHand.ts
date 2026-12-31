// Was eine Figur lose in der Hand trägt, wenn sie sich auflöst (FA-E-91). Ein kleiner Gegenstand ist mit dem Beginn weg, samt Verschluss und
// Inhalt: Sonst hinge er noch da, wenn die Hand schon fehlt. Ein großer, etwa ein Gerät mit Stiel, zerfällt mit der Figur.
import { Box3, Vector3, type Mesh, type Object3D } from "three/webgpu";
import { eachCorner, heldBy, type DissolvePart } from "./dissolveParts.ts";

const PROP = "prop_r", GONE = 1e-4;
/** So groß ist höchstens, was mit dem Beginn weg ist (m, Diagonale in Ruhe). Fläschchen und Stifte messen unter 0,2, Geräte mit Stiel über 1. */
const HAND_SIZE = 0.5;

export type Hand = { empty(on: boolean): void; /** Gehört diese Ecke zu dem, was mit dem Beginn weg ist? Fehlt, wenn nichts verschwindet. */ readonly lost?: (mesh: Mesh, vertex: number) => boolean };

/** Echte Größe des Gelenks, und wer es gerade leert: Die Spielfigur kann in zwei Räumen zugleich einen Eintrag haben. */
const emptied = new WeakMap<Object3D, { own: Vector3; by: Set<object> }>();
/** Die Größe zählt vom Beginn, nicht vom Einrichten: Clips blenden über sie Gegenstände ein und aus. */
function emptier(prop: Object3D): Hand["empty"] {
  const me = {};
  return (on) => {
    const held = emptied.get(prop);
    if (on === (held?.by.has(me) ?? false)) return;
    if (!held) { emptied.set(prop, { own: prop.scale.clone(), by: new Set([me]) }); prop.scale.setScalar(GONE); return; }
    if (on) held.by.add(me); else held.by.delete(me);
    if (!held.by.size) { prop.scale.copy(held.own); emptied.delete(prop); }
  };
}

/** `parts`: alle Netze der Figur in Ruhe, auch die ohne Fassung zum Auflösen */
export function handOf(root: Object3D, parts: readonly DissolvePart[]): Hand {
  const prop = root.getObjectByName(PROP), hung = new Set<Object3D>(), box = new Box3(), shares = new Map<Mesh, (vertex: number) => number>();
  if (!prop) return { empty() {} };
  prop.traverse((o) => hung.add(o));
  const lost = (mesh: Mesh, vertex: number): boolean => {
    let share = shares.get(mesh);
    if (!share) shares.set(mesh, share = heldBy(mesh, hung));
    return share(vertex) > 0.5 || (hung.has(mesh) && !("skeleton" in mesh));
  };
  for (const part of parts) eachCorner(part, (at, i) => { if (lost(part.mesh, i)) box.expandByPoint(at); });
  return box.getSize(new Vector3()).length() > HAND_SIZE ? { empty() {} } : { empty: emptier(prop), lost };
}
