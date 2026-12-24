// Graukasten eines Assets: Kästen aus grundriss.json, Klickkörper und Raumteile. Hat dieselbe Form wie eine geladene GLB
// und wird von der Bühne genauso behandelt.
import { BoxGeometry, DoubleSide, Group, MathUtils, Mesh, MeshBasicNodeMaterial, PlaneGeometry, type Material, type Object3D } from "three/webgpu";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { ASSET_BOXES, greyBoxes, type GreyBox } from "./greybox.ts";
import { GREY_FIXED, GREY_PARTS, REPLACED_BOXES, type GreyPart, type PartState } from "./greyParts.ts";
import { indexNodes, type LoadedAsset } from "./assets.ts";
import { DOOR_SIZE } from "./doors.ts";
import { createGreyKit, type GreyKit, type Tone } from "./greyKit.ts";

/** Zusätzlich zur GLB-Form: Zustände, die sonst aus den Fragmenten in world3d kommen. */
export type GreyAsset = LoadedAsset & { grey: { sync(state: PartState, options?: { snap?: boolean }): void; update(time: number): void } };

/** Klickkörper sind etwas größer als das Objekt (3 bis 6 cm). */
export const TARGET_PADDING = 0.05;
/** Nur Raycaster sehen diese Ebene, die Kamera nicht. */
export const TARGET_LAYER = 1;

const MATERIAL = new MeshBasicNodeMaterial();

/** Unsichtbarer Klickkörper. `target`: Ziel-ID wie im Kern. */
export function targetBody(geometry: BoxGeometry | Mesh["geometry"], target: string): Mesh {
  const o = new Mesh(geometry, MATERIAL);
  o.userData.name = `hotspot:${target}`;
  return asTarget(o, target);
}

export function asTarget<T extends Object3D>(o: T, target: string): T {
  o.traverse((c) => { c.layers.set(TARGET_LAYER); c.userData.target = target; c.castShadow = c.receiveShadow = false; });
  return o;
}

const NAMES: Record<string, string> = {
  "hotspot-fass": "Funkenpulver", "hotspot-spender": "Zahnrad-Spender", "hotspot-schild-dinge": "Museumsschild", "hotspot-schild-logik": "Museumsschild", "hotspot-schalter": "Hauptschalter",
  "hotspot-schautafel": "Schautafel", schaltsaeule: "Hauptschalter", "schautafel an Ketten": "Schautafel", "hohes-regal": "Regal", bogenfenster: "Fenster", "vordergrundkiste": "Kiste", "kisten-rechts-vorn": "Kisten",
  "hotspot-schild-foyer": "Museumsschild", "hotspot-schild-tiefe": "Museumsschild", "hotspot-schild-erzaehlung": "Museumsschild", "hotspot-tor": "Großes Tor", "hotspot-bueste": "Professor Polygon", "hotspot-gemaelde": "Fluchtpunkt",
  "hotspot-vitrine-1": "Riesenstiefel", "hotspot-vitrine-2": "Kompass", "hotspot-vitrine-3": "Lineal", brunnenbecken: "Brunnen", "gelaender-links": "Geländer", "gelaender-rechts": "Geländer", "saeule-links": "Säule", "saeule-rechts": "Säule", stuhlreihe: "Stuhlreihe",
  "portraet-gruenderin": "Porträt der Gründerin", "vorhangkordel": "Vorhangkordel", "kulisse-huegel mit burg": "Kulisse Burg", "podest vor dem Portal": "Podest", "podest im Buehnenhaus": "Bühnenhaus",
};
const labelOf = (name: string) => {
  const key = name.replace(/ \(.*/, "").replace(/^hotspot-/, "");
  return NAMES[name] ?? NAMES[key] ?? key.charAt(0).toUpperCase() + key.slice(1).replaceAll("-", " ");
};
/** Kästen ohne Schrift: zu klein, zu hoch oder schon beschriftet. */
const SILENT = /^(hotspot-(hebel|lampen|kessel|schacht)|wand(stuetze|rohr|pfeiler)|balken|deckenbalken|traeger|lagerbock|riemen|fallrohr|manometer|kette|fensterbank|oelfleck|schraubstock|abzugsrohre|dampfrohr|rohrleitung|deckenrohr|deckenlampe|gehoerschutz|regal|bogenfenster|uhr$|zahnradstaender|lampentafel|wegweiser)/;

const TONE_OF: Record<string, Tone> = {
  werkbank: "wood", "hohes-regal": "wood", wandregale: "wood", kisten: "wood", "werkstatt-huelle": "wood", spind: "metal", kessel: "machine", pult: "machine", schacht: "machine", gitterroste: "dark",
};

function boxMesh(k: GreyKit, b: GreyBox): Object3D {
  const size = [0, 1, 2].map((i) => b.max[i]! - b.min[i]!) as [number, number, number];
  const mid = [0, 1, 2].map((i) => (b.max[i]! + b.min[i]!) / 2) as [number, number, number];
  const root = new Group();
  turnAround(root, b);
  // Was im Boden liegt (Roste, Öl), zeichnet der Graukasten als flache Platte darauf.
  if (b.max[1] <= 0) { root.add(k.box([size[0], 0.008, size[2]], [mid[0], 0.005, mid[2]], "dark")); return root; }
  root.add(k.box(size, mid, b.hotspot ? "target" : TONE_OF[b.asset] ?? "metal"));
  if (!SILENT.test(b.name)) {
    const height = Math.min(0.12, size[1] * 0.5);
    const at: [number, number, number] = [mid[0], b.name === "schaltsaeule" ? 0.55 : MathUtils.clamp(1.75, b.min[1] + height, b.max[1] - height * 0.9), b.max[2] + 0.006];
    // An der Seitenwand steht die Schmalseite zur Kamera, die Schrift bleibt trotzdem vorn.
    root.add(k.label(labelOf(b.name), height, at, { maxWidth: size[0] * 0.94 }));
  }
  return root;
}

/** Dreht ein Objekt mit raumfesten Koordinaten um die Mitte seines Kastens. */
function turnAround(o: Object3D, { min, max, turn }: GreyBox) {
  const [x, z] = [(min[0] + max[0]) / 2, (min[2] + max[2]) / 2], [c, s] = [Math.cos(turn), Math.sin(turn)];
  o.rotation.y = turn;
  o.position.set(x - c * x - s * z, 0, z + s * x - c * z);
}

export function buildParts(parts: GreyPart[], children: Object3D[] = [], k = createGreyKit()): GreyAsset {
  const root = new Group();
  for (const child of children) root.add(child);
  const items = parts.map((part) => {
    const holder = new Group(), object = part.build(k);
    holder.add(object);
    if (typeof part.when === "string") holder.userData.name = `grau:${part.when}`;
    root.add(holder);
    return { part, holder, object, on: false, level: 0 };
  });
  let last = 0;
  return {
    root, node: indexNodes(root), clips: [],
    grey: {
      sync(state, { snap = false } = {}) {
        for (const i of items) {
          i.on = typeof i.part.when === "string" ? (state.visible.get(i.part.when) ?? true) : i.part.when(state);
          if (i.part.drives) { if (snap) i.level = i.on ? 1 : 0; } else i.holder.visible = i.on;
        }
      },
      update(time) {
        const dt = Math.min(0.1, Math.max(0, time - last));
        last = time;
        for (const i of items) {
          if (i.part.drives) i.level = MathUtils.clamp(i.level + ((i.on ? 1 : -1) * dt) / i.part.drives.sec, 0, 1);
          if (i.holder.visible) i.part.move?.(i.object, time, MathUtils.smoothstep(i.level, 0, 1));
        }
      },
    },
  };
}

/** Graukasten in raumlokalen Metern, Ursprung = Raumpunkt (0, 0). Türen baut `buildGreyDoor`. */
export function buildGreyAsset(k: GreyKit, room: string, asset: string): GreyAsset {
  if (!ASSET_BOXES[room]?.[asset]) throw new Error(`asset.unknown: „${asset}“ hat keinen Graukasten in „${room}“`);
  const children: Object3D[] = [];
  for (const b of greyBoxes(room).filter((g) => g.asset === asset)) {
    if (b.solid && !REPLACED_BOXES[room]?.includes(b.name)) children.push(boxMesh(k, b));
    if (b.hotspot) {
      const middle = [0, 1, 2].map((i) => (b.max[i]! + b.min[i]!) / 2) as [number, number, number];
      const pieces = (b.shape ?? [b]).map((s) => {
        const [w, h, d] = [0, 1, 2].map((i) => s.max[i]! - s.min[i]! + 2 * TARGET_PADDING), at = [0, 1, 2].map((i) => (s.max[i]! + s.min[i]!) / 2 - middle[i]!);
        return new BoxGeometry(w, h, d).translate(at[0]!, at[1]!, at[2]!);
      });
      const body = targetBody(pieces.length > 1 ? mergeGeometries(pieces) : pieces[0]!, b.hotspot);
      body.position.set(...middle);
      body.rotation.y = b.turn;
      children.push(body);
    }
  }
  for (const f of GREY_FIXED[room] ?? []) if (f.asset === asset) children.push(f.build(k));
  return buildParts((GREY_PARTS[room] ?? []).filter((p) => p.asset === asset), children, k);
}

/** Bewegter Knoten der Tür: der Flügel, bei immer offenen Türen der Lichtschleier in der Öffnung. Beide nur im eigenen Asset eindeutig. */
export const DOOR_LEAF = "pivot:tuerblatt", DOOR_VEIL = "pivot:schleier";

export type GreyDoor = { front: string; back: string; leaf: number; open: boolean; label: string };

/**
 * Tür samt Laibung in Asset-Koordinaten: Ursprung in der vorderen Wandfläche, vorn (+Z) schlägt der Flügel auf. Bei
 * negativem `leaf` sitzt die Angel links (x = −0,55), sonst rechts. `front`, `back`: Hotspot auf jeder Seite.
 */
export function buildGreyDoor(k: GreyKit, { front, back, leaf: degrees, open, label }: GreyDoor): GreyAsset {
  const { width: w, height: h, wall: d } = DOOR_SIZE, side = degrees < 0 ? 1 : -1;
  const leaf = new Group(), moved: Object3D[] = [leaf];
  leaf.position.set((-side * w) / 2, 0, -0.03);
  leaf.add(k.box([w - 0.05, h - 0.05, 0.06], [(side * w) / 2, h / 2 - 0.025, 0], "wood"), k.box([0.05, 0.2, 0.14], [side * (w - 0.12), 1.05, 0], "gold"));
  for (const y of [0.4, 1.9]) leaf.add(k.box([w - 0.1, 0.09, 0.075], [(side * w) / 2, y, 0], "metal"));
  leaf.add(k.label(label, 0.12, [(side * w) / 2, 1.6, 0.045], { opacity: 0.9, maxWidth: w - 0.15 }));
  if (open) {
    leaf.rotation.y = MathUtils.degToRad(degrees);
    const veil = k.glow(new PlaneGeometry(w, h), 0xffc68a, 0.8, [0, h / 2, -d / 2], 0.7);
    veil.userData.name = DOOR_VEIL;
    (veil.material as Material).side = DoubleSide;
    moved.push(veil);
  } else leaf.userData.name = DOOR_LEAF;
  const jamb = [k.box([0.02, h, d], [-w / 2 - 0.01, h / 2, -d / 2], "wall"), k.box([0.02, h, d], [w / 2 + 0.01, h / 2, -d / 2], "wall"), k.box([w, 0.02, d], [0, h + 0.01, -d / 2], "wall"), k.box([w, 0.02, d], [0, -0.008, -d / 2], "wall")];
  // Je Seite ein Körper von der Wandmitte 40 cm in den Raum, fest am Rahmen, damit er beim Öffnen stehen bleibt.
  const bodies = ([[front, 0.1], [back, -d - 0.1]] as const).map(([hotspot, z]) => { const b = targetBody(new BoxGeometry(w + 0.1, h + 0.1, 0.6), hotspot); b.position.set(0, h / 2, z); return b; });
  return buildParts([], [...moved, ...jamb, ...bodies], k);
}
