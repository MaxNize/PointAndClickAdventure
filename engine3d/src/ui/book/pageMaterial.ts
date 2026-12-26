// Oberflächen aus Papier im Buch vor der Kamera: ein Blatt mit zwei beschriebenen Seiten und der Schnitt der übrigen Lagen.
import { Color, DataTexture, DoubleSide, LinearFilter, LinearMipmapLinearFilter, MeshStandardNodeMaterial, SRGBColorSpace, type Node, type Texture } from "three/webgpu";
import { attribute, color, float, Fn, mix, mx_noise_float, normalLocal, positionGeometry, positionViewDirection, select, smoothstep, texture, transformNormalToView, uniform, uv, vec2, vec3, vec4 } from "three/tsl";

/** Eine beschriebene Seite. `written`: So weit ist die Feder, 0 leer, ab 1,1 alles trocken. */
export type Page = { paper: Texture; ink: Texture; clock: Texture; /** Was hier stand, bevor die Feder darüberging, sonst leer */ before: Texture; written: number; dispose(): void };
/** Filter wie bei den gemalten Seiten (ink/paint.ts): WebGPU behält den Abtaster der ersten Textur, sonst bliebe die Schrift zackig. */
const dot = (r: number, g: number, b: number, a: number, mipmaps = true) => {
  const t = new DataTexture(new Uint8Array([r, g, b, a]), 1, 1);
  Object.assign(t, { colorSpace: SRGBColorSpace, magFilter: LinearFilter, minFilter: mipmaps ? LinearMipmapLinearFilter : LinearFilter, generateMipmaps: mipmaps, anisotropy: 8, needsUpdate: true });
  return t;
};
const blank = (): Page => ({ paper: dot(226, 206, 163, 255), ink: dot(0, 0, 0, 0), before: dot(0, 0, 0, 0), clock: dot(0, 0, 0, 255, false), written: 2, dispose() {} });
/** Leeres Blatt, bis das Papier gemalt ist */
export const BLANK = blank();
/** Gleiche Texturen fasst three beim Übersetzen zu einer zusammen, dann zeigten beide Seiten dasselbe. Deshalb hat die Rückseite eigene. */
const BEHIND = blank();

const WET = 0.16, GLOW = color(new Color(0xff7a22));
type Face = { page: Page; paper: ReturnType<typeof texture>; ink: ReturnType<typeof texture>; clock: ReturnType<typeof texture>; before: ReturnType<typeof texture>; written: { value: number } };

/** `recto` liegt offen rechts, `verso` links. Beide lesen richtig herum, das Papier ist zum Bund hin gleich. */
export function leafMaterial() {
  const m = new MeshStandardNodeMaterial({ side: DoubleSide, metalness: 0 }), s = uv().x, v = uv().y;
  const face = (left: boolean): { f: Face; node: { tone: Node<"vec3">; cover: Node<"float">; wet: Node<"float">; tip: Node<"float"> } } => {
    const at = vec2(left ? s.oneMinus() : s, v), from = left ? BEHIND : BLANK, written = uniform(2), paper = texture(from.paper, vec2(s.oneMinus(), v)), ink = texture(from.ink, at), clock = texture(from.clock, at), before = texture(from.before, at);
    // Die Tinte zieht ungleich ein, deshalb zittert ihr Rand ein wenig.
    const age = written.sub(clock.r).add(mx_noise_float(at.mul(vec2(420, 500))).mul(0.006)), passed = smoothstep(0, 0.012, age), there = passed.mul(ink.a), wet = smoothstep(WET, 0, age).mul(there);
    // Etwas kühleres Papier und dunklere Tinte gleichen das warme Licht aus, so bleiben Farben und Kontrast wie auf der Doppelseite.
    const page = paper.rgb.mul(vec3(0.98, 1.02, 1.14)), dry = ink.rgb.mul(0.56), old = mix(page, before.rgb.mul(0.56), before.a), tone = mix(old, mix(page, mix(dry, dry.mul(0.68), wet), ink.a), passed), tip = smoothstep(0.045, 0, age).mul(there);
    return { f: { page: BLANK, paper, ink, clock, before, written } as unknown as Face, node: { tone: mix(tone, GLOW.mul(0.32), tip), cover: paper.a, wet, tip } as never };
  };
  const recto = face(false), verso = face(true), view = transformNormalToView(normalLocal), front = view.dot(positionViewDirection).greaterThan(0);
  const pick = <T extends "tone" | "cover" | "wet" | "tip">(k: T) => select(front, recto.node[k] as never, verso.node[k] as never) as never as Node<T extends "tone" ? "vec3" : "float">;
  // Im Bund fängt sich das Licht: Nah am Rücken wird es dunkel, umso mehr, je weiter das Buch offen ist.
  const gutter = uniform(1), fold = mix(float(1), mix(float(0.2), float(1), smoothstep(-0.012, 0.085, s)), gutter);
  m.colorNode = vec4((pick("tone") as Node<"vec3">).mul(fold), 1);
  m.opacityNode = pick("cover");
  m.alphaTest = 0.5;
  m.roughnessNode = mix(float(0.92), float(0.8), pick("wet"));
  m.normalNode = view.mul(select(front, float(1), float(-1)));
  // Wo die Feder gerade steht, glimmt Guttas Kupfer auf.
  m.emissiveNode = GLOW.mul(pick("tip")).mul(1.5);
  const show = ({ f }: { f: Face }, page: Page) => { f.page = page; };
  return {
    material: m,
    set(right: Page, left: Page) { show(recto, right); show(verso, left); },
    update(open: number) { for (const { f } of [recto, verso]) { f.paper.value = f.page.paper; f.ink.value = f.page.ink; f.clock.value = f.page.clock; f.before.value = f.page.before; f.written.value = f.page.written; } gutter.value = open; },
    has: (page: Page) => recto.f.page === page || verso.f.page === page,
  };
}

/** Schnitt: feine, ungleiche Kanten der Blätter. `level` zählt die Lagen vom Deckel aus. */
export function edgeMaterial() {
  const m = new MeshStandardNodeMaterial({ side: DoubleSide, roughness: 0.95, metalness: 0 }), level = attribute<"float">("level", "float"), long = positionGeometry.x.add(positionGeometry.z);
  m.colorNode = Fn(() => {
    const fine = mx_noise_float(vec2(level.mul(5.3), long.mul(9))), rough = mx_noise_float(vec2(level.mul(1.1), long.mul(26))), stain = mx_noise_float(vec3(positionGeometry.mul(24)));
    const tone = mix(color(0x6b4620), color(0xdcc28c), smoothstep(-0.55, 0.45, fine.add(rough.mul(0.5))));
    return vec4(tone.mul(stain.mul(0.25).add(0.9)).mul(attribute<"float">("shade", "float")), 1);
  })();
  m.normalNode = transformNormalToView(normalLocal);
  return m;
}
