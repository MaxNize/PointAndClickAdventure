// Bausteine des Graukastens: graue Körper mit wenigen Farbtönen, Leuchtflächen und dezente Beschriftung. Alles davon
// verschwindet, sobald die echten Assets da sind.
import type { BufferGeometry} from "three/webgpu";
import {
  BoxGeometry, CanvasTexture, Color, CylinderGeometry, DoubleSide, Group, Mesh, MeshBasicNodeMaterial, PlaneGeometry,
  SphereGeometry, SRGBColorSpace, TorusGeometry, type Material, type Object3D,
} from "three/webgpu";
import { keep } from "../materials/kept.ts";
import { RoomMaterial } from "../materials/roomMaterial.ts";

export type Tone = "wall" | "floor" | "wood" | "metal" | "machine" | "target" | "dark" | "red" | "gold";
const TONES: Record<Tone, number> = {
  wall: 0x7a6258, floor: 0x5b463d, wood: 0x6b5044, metal: 0x6f6a6c, machine: 0x7d6e69, target: 0x9a8374, dark: 0x241a1c, red: 0xb8453a, gold: 0xd39a4a,
};

/** Farbton des Graukastens oder eine eigene Farbe aus den Daten (`#8a6a4a`) */
export type Paint = Tone | `#${string}`;

export type At = [x: number, y: number, z: number];

/** Eine Palette je Lichtgruppe, damit alle Körper mit gleichem Ton ein Material teilen. */
export type GreyKit = ReturnType<typeof createGreyKit>;

export function createGreyKit() {
  const tones = new Map<Paint, Material>();
  const material = (tone: Paint) => {
    let m = tones.get(tone);
    if (!m) tones.set(tone, (m = keep(new RoomMaterial({ color: TONES[tone as Tone] ?? tone, roughness: 0.86 }))));
    return m;
  };
  const place = <T extends Object3D>(o: T, at: At): T => { o.position.set(...at); return o; };
  const mesh = (geometry: BufferGeometry, m: Material, at: At, shadow = true) => {
    const o = place(new Mesh(geometry, m), at);
    o.castShadow = o.receiveShadow = shadow;
    return o;
  };
  return {
    material,
    box: (size: At, at: At, tone: Paint) => mesh(new BoxGeometry(...size), material(tone), at),
    cylinder: (radius: number, height: number, at: At, tone: Tone) => mesh(new CylinderGeometry(radius, radius, height, 20), material(tone), at),
    sphere: (radius: number, at: At, tone: Tone) => mesh(new SphereGeometry(radius, 20, 14), material(tone), at),
    ring: (radius: number, tube: number, at: At, tone: Tone) => mesh(new TorusGeometry(radius, tube, 8, 28), material(tone), at),
    /** Leuchtkörper. `power` über 1 überstrahlt. */
    glow: (geometry: BufferGeometry, color: number, power: number, at: At, opacity = 1) => {
      const m = new MeshBasicNodeMaterial({ color: new Color(color).multiplyScalar(power), opacity, transparent: opacity < 1, depthWrite: opacity === 1 });
      return mesh(geometry, m, at, false);
    },
    /** Zahnrad mit sichtbaren Zähnen, Achse Z, damit man sieht, ob es dreht. */
    gear(radius: number, width: number, teeth: number, at: At, tone: Tone) {
      const wheel = new Group();
      const disc = new Mesh(new CylinderGeometry(radius * 0.9, radius * 0.9, width, 32), material(tone));
      disc.rotation.x = Math.PI / 2;
      wheel.add(disc);
      const tooth = new BoxGeometry(radius * 0.2, (Math.PI * radius) / teeth, width);
      for (let i = 0; i < teeth; i++) {
        const a = (i / teeth) * 2 * Math.PI, t = new Mesh(tooth, material(tone));
        t.position.set(Math.cos(a) * radius * 0.95, Math.sin(a) * radius * 0.95, 0);
        t.rotation.z = a;
        wheel.add(t);
      }
      for (const a of [0, 1]) {
        const spoke = new Mesh(new BoxGeometry(radius * 1.5, radius * 0.12, width * 1.15), material("dark"));
        spoke.rotation.z = (a * Math.PI) / 2;
        wheel.add(spoke);
      }
      wheel.traverse((o) => { o.castShadow = o.receiveShadow = true; });
      return place(wheel, at);
    },
    label: (text: string, height: number, at: At, options?: LabelOptions) => place(label(text, height, options), at),
  };
}

type LabelOptions = { color?: string; opacity?: number; maxWidth?: number };

/** Schrift auf einer durchsichtigen Fläche, blickt nach +Z. `height`: Schrifthöhe in Metern. */
function label(text: string, height: number, { color = "#f0d9b8", opacity = 0.62, maxWidth }: LabelOptions = {}) {
  const canvas = document.createElement("canvas"), px = 64;
  const font = `600 ${px * 0.72}px system-ui, sans-serif`;
  let c = canvas.getContext("2d")!;
  c.font = font;
  canvas.width = Math.ceil(c.measureText(text).width) + 16;
  canvas.height = px;
  c = canvas.getContext("2d")!; // Größe ändern setzt den Kontext zurück
  Object.assign(c, { font, fillStyle: color, textBaseline: "middle", textAlign: "center" });
  c.fillText(text, canvas.width / 2, px / 2);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  const width = (height * canvas.width) / px, fit = maxWidth === undefined ? 1 : Math.min(1, maxWidth / width);
  const o = new Mesh(new PlaneGeometry(width * fit, height * fit), new MeshBasicNodeMaterial({ map, transparent: true, opacity, depthWrite: false, side: DoubleSide }));
  o.name = "beschriftung";
  return o;
}
