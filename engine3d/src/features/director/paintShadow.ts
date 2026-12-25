// Lios gemalter Schatten im großen Gemälde. Die Farben der Landschaft sind gemalt und nehmen weder Licht noch Schatten an. Ohne
// eigenen Schatten schwebte Lio darüber. Ein flacher Streifen (56 Dreiecke) dunkelt den Boden ab, weg von der gemalten Sonne.
import { BufferAttribute, BufferGeometry, Mesh, MeshBasicNodeMaterial, type Object3D } from "three/webgpu";
import type { RoomPart, WorldContext } from "../../world/context.ts";
import { METERS_PER_UNIT } from "../../world/roomFrame.ts";
import type { StageRoom } from "../../world/stage.ts";

/** Gemalte Sonne im Grundriss der Galerie (m), weit hinten über dem Weg (assets-src/fluchtpunkt/licht.ts) */
const SUN = { x: 4.8, z: -39 };
/** Höhe über dem Boden (m): über den Pinselstrichen, die bis 2,2 cm hoch liegen */
const LIFT = 0.03;
/** Dieselbe Farbe wie das Dunkel des gemalten Bodens */
const COLOR = "#1f131d", DARK = 0.9;
/** Umriss vom Fuß zum Kopf: Abstand (m), halbe Breite (m), Dunkel am Rand der Beine und in der Mitte. Die Beine lassen Licht durch. */
const ROWS: readonly (readonly [number, number, number, number])[] = [[-0.26, 0.08, 0, 0], [-0.06, 0.18, 0.85, 0.95], [0.4, 0.2, 1, 0.75], [1.1, 0.27, 1, 0.9], [1.7, 0.34, 0.95, 1], [2.5, 0.36, 0.85, 0.9], [3.1, 0.22, 0.7, 0.75], [3.7, 0.15, 0.15, 0.2]];
/** Quer zum Streifen: Anteil der halben Breite. Außen läuft er weich aus. */
const ACROSS = [-1.35, -0.75, 0, 0.75, 1.35];
/** Kurz vor dem Rahmen vergeht der Schatten (m), denn dort endet das Feld. */
const FADE = 0.9;

function geometry(): BufferGeometry {
  const at: number[] = [], color: number[] = [], index: number[] = [], n = ACROSS.length;
  ROWS.forEach(([z, half, edge, middle], r) => ACROSS.forEach((a, c) => {
    at.push(a * half, 0, z);
    color.push(1, 1, 1, c === 0 || c === n - 1 ? 0 : c === 2 ? middle : edge);
    if (r && c) { const i = r * n + c; index.push(i - n - 1, i - 1, i - n, i - n, i - 1, i); }
  }));
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(at), 3));
  g.setAttribute("normal", new BufferAttribute(new Float32Array(at.map((_, i) => (i % 3 === 1 ? 1 : 0))), 3));
  g.setAttribute("color", new BufferAttribute(new Float32Array(color), 4));
  g.setIndex(index);
  return g;
}

/** `body`: Lio in der Welt */
export function createPaintShadow({ stage }: Pick<WorldContext, "stage">, body: Object3D) {
  return { room: (room: StageRoom): RoomPart | undefined => (room.id === "galerie" && room.world.annex ? shadowIn(room, stage, body) : undefined) };
}

function shadowIn(room: StageRoom, stage: Pick<WorldContext["stage"], "active">, body: Object3D): RoomPart {
  const material = new MeshBasicNodeMaterial({ color: COLOR, vertexColors: true, transparent: true, depthWrite: false });
  const mesh = new Mesh(geometry(), material);
  mesh.name = "gemalter-schatten";
  mesh.frustumCulled = false;
  room.group.add(mesh);
  return {
    update() {
      const [px, py] = room.frame.toPlan(body.position), x = px * METERS_PER_UNIT, z = py * METERS_PER_UNIT, inside = stage.active === room && z < 0;
      // Nie unsichtbar schalten: Sein Programm entsteht mit denen des Raums beim Laden.
      mesh.position.set(x, inside ? body.position.y - room.group.position.y + LIFT : -5, z);
      mesh.rotation.y = Math.atan2(x - SUN.x, z - SUN.z);
      mesh.scale.z = inside ? Math.max(0.05, Math.min(1, -z / 3.9)) : 1;
      material.opacity = DARK * Math.min(1, Math.max(0, -z / FADE));
    },
    dispose() { mesh.removeFromParent(); mesh.geometry.dispose(); material.dispose(); },
  };
}
