// Licht an der Zimmertür: der Spalt darunter, der Keil auf den Dielen und der helle Gang dahinter. Es sind leuchtende Flächen mit
// einem gemeinsamen Material, keine Lampen: Eine neue Lampe baute alle Programme des Raums neu. Raumlokale Meter.
// Baustein `tuerlicht` für szenen.json, seine Kurven stehen in blocks.ts.
import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, CustomBlending, DoubleSide, MathUtils, Mesh, MeshBasicNodeMaterial, OneFactor, SrcAlphaFactor, type Group } from "three/webgpu";
import { uniform, vertexColor } from "three/tsl";
import { occlusion } from "../../materials/switches.ts";
import type { Block, BlockRoom } from "../../world/gameExtras.ts";
import { METERS_PER_UNIT } from "../../world/roomFrame.ts";
import { flames, hallway } from "./hallway.ts";

const DOOR = "tuer-zimmer", GOLD = new Color("#ffb45a"), HALF = 0.5, STRIP = 0.011;
type Corner = readonly [x: number, y: number, z: number, light: number];
/** Viereck aus vier Ecken im Kreis, `light` 0 bis 1 */
function quad(corners: readonly Corner[]): BufferGeometry {
  const g = new BufferGeometry(), order = [0, 1, 2, 0, 2, 3];
  g.setAttribute("position", new BufferAttribute(new Float32Array(order.flatMap((i) => corners[i]!.slice(0, 3))), 3));
  g.setAttribute("color", new BufferAttribute(new Float32Array(order.flatMap((i) => { const s = corners[i]![3]; return [GOLD.r * s, GOLD.g * s, GOLD.b * s]; })), 3));
  // Ohne Normalen rauscht die Verdeckung auf den Flächen.
  g.computeVertexNormals();
  return g;
}
const flat = (x0: number, x1: number, y: number, z: number) => quad([[x0, y - STRIP / 2, z, 1], [x1, y - STRIP / 2, z, 1], [x1, y + STRIP / 2, z, 1], [x0, y + STRIP / 2, z, 1]]);

/** Mitte der Tür in Metern, sie steht in der Wand z = 0 */
export const doorAt = ({ world }: BlockRoom["plan"]) => world.assets.find(({ id }) => id === DOOR)!.at![0] * METERS_PER_UNIT;

/**
 * Der Keil liegt über den Dielen und deckt sie zu. In Hoch zeichnet die Verdeckung der Bildkette ihre Fugen danach wieder hinein. Wo sie
 * fehlt (Stufe Niedrig), hebt ein Teil des Lichts stattdessen an, was auf dem Boden schon steht: `share` davon, `lift`-mal so stark.
 */
const BARE = { share: 0.2, lift: 3 };
export function layWedge(material: MeshBasicNodeMaterial): (level: number) => void {
  const lift = uniform(0);
  material.opacityNode = lift.mul(vertexColor().r).add(1);
  return (level) => {
    const bare = !occlusion.on;
    material.blending = bare ? CustomBlending : AdditiveBlending;
    // Bild = Licht + Boden × Deckkraft
    if (bare) { material.blendSrc = OneFactor; material.blendDst = SrcAlphaFactor; }
    lift.value = bare ? level * BARE.lift : 0;
    material.color.setScalar(bare ? level * (1 - BARE.share) : level);
  };
}

type Look = { level: number; open: number; feet: number; night: number };
/** Baut die Flächen in `group`. Zurück kommt, was sie stellt. */
function build(group: Group, door: number): (look: Look) => void {
  const add = (geometry: BufferGeometry, over = true) => {
    const material = new MeshBasicNodeMaterial({ vertexColors: true, side: DoubleSide, transparent: over, depthWrite: !over, ...(over && { blending: AdditiveBlending }) }), mesh = new Mesh(geometry, material);
    material.name = "tuerlicht";
    mesh.frustumCulled = false;
    group.add(mesh);
    return { mesh, material, set: (level: number) => { material.color.setScalar(level); mesh.visible = level > 1e-3; } };
  };
  // Der Spalt in drei Stücken: Dazwischen stehen die Füße der beiden, die draußen warten.
  const strips = [0, 1, 2].map(() => add(flat(0, 1, 0.012, 0)));
  const spill = add(quad([[door - HALF, 0.006, 0.03, 0.5], [door + HALF, 0.006, 0.03, 0.5], [door + HALF * 1.25, 0.006, 0.55, 0], [door - HALF * 1.25, 0.006, 0.55, 0]]));
  const wedge = add(quad([[0, 0.008, 0, 1], [-1, 0.008, 0, 1], [-1.9, 0.008, 3.6, 0], [0.25, 0.008, 3.6, 0]]));
  const lay = layWedge(wedge.material);
  const hall = add(hallway(), false), candles = add(flames());
  for (const { mesh } of [hall, candles]) mesh.position.x = door;
  // Die Angel sitzt links, das Licht fällt also zuerst rechts herein.
  wedge.mesh.position.set(door + HALF, 0, 0.02);
  /** `level`: Helligkeit im Verhältnis zur Belichtung, `open`: Tür 0 bis 1, `feet`: 0 niemand davor, 1 zwei stehen im Spalt, `night`: 1 dunkles Zimmer */
  return ({ level, open, feet, night }) => {
    const [from, to] = [door - HALF, door + HALF], shut = 1 - MathUtils.smoothstep(open, 0, 0.35);
    // Die Schatten kommen von rechts, erst einer, dann der andere.
    const a = MathUtils.lerp(to, door - 0.17, MathUtils.smoothstep(feet, 0, 0.7)), b = MathUtils.lerp(to, door + 0.2, MathUtils.smoothstep(feet, 0.35, 1));
    const cuts = [from, a - 0.07, Math.min(to, a + 0.07), b - 0.08, Math.min(to, b + 0.08), to];
    strips.forEach((s, i) => { const [x0, x1] = [cuts[i * 2]!, Math.max(cuts[i * 2]! + 1e-4, cuts[i * 2 + 1]!)]; s.mesh.position.x = x0; s.mesh.position.z = 0.045; s.mesh.scale.x = x1 - x0; s.set(level * 1.5 * shut); });
    spill.set(level * 0.16 * shut * night);
    wedge.mesh.scale.x = Math.max(0.02, open);
    const falls = level * 0.5 * MathUtils.smoothstep(open, 0, 0.5) * night;
    wedge.set(falls);
    lay(falls);
    for (const behind of [hall, candles]) behind.set(level * MathUtils.smoothstep(open, 0, 0.1));
  };
}

export function createDoorLight({ group, plan }: BlockRoom): Block {
  const set = build(group, doorAt(plan));
  set({ level: 1, open: 0.5, feet: 1, night: 1 }); // alles sichtbar, damit das Vorwärmen sein Programm baut
  return {
    update(_dt, { open = 0, feet = 0, night = 0 }, { exposure }) { set({ level: 1 / exposure, open, feet, night }); },
    dispose() {}, // Die Gruppe räumt die Engine frei, samt Netzen und Materialien.
  };
}
