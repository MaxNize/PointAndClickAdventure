// Zeichnet das Papiermodell auf ein eigenes Canvas über dem Spiel. Getrennt vom Renderer der Räume: Dort entsteht kein
// Programm und kein Durchgang neu, die Farben sind die des Originals, und danach verschwindet alles samt Grafikspeicher.
import { BufferAttribute, BufferGeometry, CanvasTexture, ClampToEdgeWrapping, DoubleSide, FrontSide, Group, LinearFilter, LinearMipmapLinearFilter, Mesh, PerspectiveCamera, PlaneGeometry, Points, RepeatWrapping, Scene, ShaderMaterial, type Texture, Vector4, WebGLRenderer } from "three";
import { playArea } from "../../../app/playArea.ts";
import type { Drawing, Plate } from "./drawing.ts";
import { buildPaper, FOUNTAIN, type Piece } from "./paper.ts";
import { CORNERS, riseOf, standing, type Person } from "./people.ts";
import { OPENS, type Pose, type V3 } from "./timeline.ts";

const VERTEX = /* glsl */ `
attribute vec2 draw; attribute vec2 tile;
varying vec2 vDraw; varying vec2 vTile; varying vec3 vAt; varying vec3 vEye;
void main() { vDraw = draw; vTile = tile; vAt = position; vec4 p = modelViewMatrix * vec4(position, 1.0); vEye = p.xyz; gl_Position = projectionMatrix * p; }`;

/** `KIND` 0 Ausschnitt, 1 Wand, 2 Kuppel, 3 Boden, 4 Figur */
const FRAGMENT = /* glsl */ `
uniform sampler2D map, pattern; uniform vec4 box; uniform float wave, solid, time, clip, rise;
varying vec2 vDraw; varying vec2 vTile; varying vec3 vAt; varying vec3 vEye;
float hash(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z); }
vec4 drawn(vec2 at, float bias) { vec2 uv = (at - box.xy) / box.zw; return texture2D(map, vec2(uv.x, 1. - uv.y), bias); }
void main() {
  vec2 at = vDraw;
  vec4 c, blurred;
  #if KIND == 0
    if (LOOP > 0. && at.y < 0.) at.y = mod(at.y, 72.);
    c = drawn(at, -.6); blurred = drawn(at, 3.);
  #elif KIND == 4
    c = drawn(at, -.6); blurred = drawn(at, 3.);
  #elif KIND == 3
    if (length(vAt.xz - 6.) > clip) discard;
    c = drawn(at, -.6); blurred = drawn(at, 3.5);
  #else
    c = drawn(at, -.6); blurred = drawn(at, 4.);
    vec2 uv = vTile;
    vec4 more = texture2D(pattern, uv), moreBlurred = texture2D(pattern, uv, 4.);
    // Außerhalb des Blatts gilt das Muster. In der Kuppel beginnt es über einem Ring, bis dahin laufen die Linien der Zeichnung weiter.
    float inside = step(0., at.x) * step(at.x, 1920.);
    #if KIND == 2
      inside *= step(vTile.y, .18);
    #endif
    c = mix(more, c, inside); blurred = mix(moreBlurred, blurred, inside);
  #endif
  if (c.a < .004) discard;
  // Kanten und Glut der gezeichneten Linien
  float line = smoothstep(.02, .16, dot(c.rgb - blurred.rgb, vec3(.5, .4, .1)));
  vec3 n = normalize(cross(dFdx(vEye), dFdy(vEye)));
  // Im ebenen Blatt ist der Faktor genau 1.
  vec3 light = normalize(vec3(-.35, .55, .75)), world = normalize((vec4(n, 0.) * viewMatrix).xyz);
  if (!gl_FrontFacing) world = -world;
  #if KIND == 0 || KIND == 4
    float shade = 1.;
  #else
    float shade = 1. + .62 * (dot(world, light) - light.z);
  #endif
  float grain = (noise(vAt * 46.) + noise(vAt * 110.) - 1.) * .07 * solid;
  vec3 color = c.rgb * (shade + grain);
  // Fackeln, Kerzen und Türspalt flackern, sobald das Blatt lebt.
  #if KIND == 1
    float torch = exp(-pow(distance(at, vec2(781., 430.)) / 120., 2.)) * (.7 + .3 * sin(time * 13. + sin(time * 7.3) * 2.)) + exp(-pow(distance(at, vec2(1139., 430.)) / 120., 2.)) * (.7 + .3 * sin(time * 11.4 + sin(time * 8.1) * 2.));
    color += c.rgb * torch * .5 * solid;
  #endif
  // Die Welle: Vor ihr glühen die Linien auf, an ihr brennt ein goldener Saum, dahinter ist das Papier fort.
  vec2 way = vAt.xz - vec2(6., 5.3);
  float d = length(way) + max(vAt.y, 0.) * .75, rough = (noise(vAt * 2.2) - .5) * 1.5 + (noise(vAt * 9.) - .5) * .5 + (noise(vAt * 30.) - .5) * .16;
  float left = d + rough - wave;
  float hot = smoothstep(2.6, .2, left) * step(-20., wave);
  #if KIND == 4
    hot *= smoothstep(-1.6, 0., left); // Die Figur bleibt stehen und verglüht wieder.
  #endif
  color += vec3(1., .66, .26) * c.a * (line * hot * 1.1 + hot * hot * .12);
  #if KIND == 4
    // Die Figur überlebt die Welle. Erst wenn hinter ihr alles steht, läuft ihr eigener Saum von den Füßen zum Scheitel.
    left = vAt.y - rise + ((noise(vAt * 9.) - .5) * .3 + (noise(vAt * 30.) - .5) * .1);
    left *= 2.;
    color += vec3(1., .66, .26) * c.a * line * smoothstep(1.4, .1, left) * 1.2;
  #endif
  float rim = smoothstep(.26, .0, left);
  color = mix(color, vec3(1., .8, .42) * c.a, rim * .95);
  float keep = smoothstep(-.02, .03, left);
  gl_FragColor = vec4(color, c.a) * keep;
}`;

/** Goldstaub, der beim Aufklappen aus dem Papier steigt */
const FULL = "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 1., 1.); }";
const DUST = /* glsl */ `
attribute vec4 seed; uniform float time, wave; varying float vGlow;
void main() { float life = fract(time * (.05 + .06 * seed.w) + seed.w * 7.3), on = smoothstep(1.2, 3., time);
  vec3 p = vec3(seed.x + sin(time * .5 + seed.w * 40.) * .4, seed.y * 7. + life * 2.2, seed.z + cos(time * .4 + seed.w * 60.) * .4);
  vec4 at = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * at;
  float d = length(p.xz - vec2(6., 5.3)) + p.y * .75, near = exp(-abs(d - wave) * .9);
  vGlow = on * sin(life * 3.14159) * (.35 + .65 * sin(time * 2. + seed.w * 90.) * .5 + near * 1.6);
  gl_PointSize = min(9., (12. + 22. * seed.w + near * 26.) / -at.z); }`;
const SPARK = "varying float vGlow; void main() { float r = length(gl_PointCoord - .5) * 2.; float a = max(0., 1. - r); gl_FragColor = vec4(vec3(1., .74, .36) * a * a * max(vGlow, 0.), 0.); }";
/** Randabdunklung des Originals, solange das Blatt eben ist */
const EDGE = "varying vec2 vUv; uniform float solid; void main() { float d = length((vUv - vec2(.5, .5)) * vec2(1920., 1080.)) / 1150.; gl_FragColor = vec4(0., 0., 0., clamp((d - .55) / .45, 0., 1.) * .25 * (1. - solid)); }";

const BACK = /* glsl */ `
varying vec2 vUv; uniform float cover;
void main() { float d = length((vUv - vec2(.5, .42)) * vec2(1.25, 1.)); vec3 c = mix(vec3(.23, .115, .11), vec3(.045, .025, .04), smoothstep(.0, .75, d));
  float n = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453); gl_FragColor = vec4(c + (n - .5) / 255., 1.) * cover; }`;

export type Theatre = {
  readonly canvas: HTMLCanvasElement;
  /** `pixels`: Breite des Spielbilds in Bildpunkten, damit beim Übergang nichts weicher oder schärfer wird. */
  render(pose: Pose, time: number, camera: PerspectiveCamera, pixels: number): void;
  /** Legt das letzte Bild über das Spiel und lässt es in `sec` Sekunden vergehen. */
  fade(sec: number): Promise<void>;
  dispose(): void;
};

function texture(image: ImageBitmap, repeat = false): Texture {
  const t = new CanvasTexture(image);
  t.flipY = false; // schon gewendet, siehe drawing.ts
  t.premultiplyAlpha = false;
  t.minFilter = LinearMipmapLinearFilter;
  t.magFilter = LinearFilter;
  t.anisotropy = 8;
  t.wrapS = repeat ? RepeatWrapping : ClampToEdgeWrapping;
  t.wrapT = ClampToEdgeWrapping;
  return t;
}

export function createTheatre(drawing: Drawing, place: { position: readonly [number, number, number]; rotationY: number }, people: readonly Person[]): Theatre {
  const canvas = document.createElement("canvas");
  canvas.dataset.testid = "auffaltung";
  canvas.style.cssText = "position:fixed;inset:0;width:100%;height:100%;z-index:39;cursor:pointer;touch-action:none";
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: "high-performance" });
  renderer.setClearColor(0, 0);
  const scene = new Scene(), model = new Group(), view = new PerspectiveCamera();
  model.position.set(...place.position);
  model.rotation.y = (place.rotationY * Math.PI) / 180;
  scene.add(model);
  const shared = { wave: { value: -99 }, solid: { value: 0 }, time: { value: 0 }, clip: { value: 99 } }, trash: { dispose(): void }[] = [];
  const own = <T extends { dispose(): void }>(x: T) => { trash.push(x); return x; };
  const plates = new Map<Plate, Texture>(), dome = own(texture(drawing.domeTile)), back = own(texture(drawing.wallTile, true));
  const pieces: { piece: Piece; points: BufferAttribute }[] = [], materials = new Map<string, ShaderMaterial>();
  buildPaper().forEach((piece, order) => {
    const plate = drawing.plates.get(piece.name === "dome" ? "wall" : piece.name)!, kind = { wall: 1, dome: 2, floor: 3 }[piece.name as string] ?? 0;
    let map = plates.get(plate);
    if (!map) plates.set(plate, (map = own(texture(plate.image))));
    let material = materials.get(piece.name);
    if (!material) materials.set(piece.name, (material = own(new ShaderMaterial({
      vertexShader: VERTEX, fragmentShader: FRAGMENT, defines: { KIND: kind, LOOP: piece.name === "chandelier" ? "1." : "0." },
      uniforms: { ...shared, map: { value: map }, pattern: { value: kind === 2 ? dome : back }, box: { value: new Vector4(...plate.box) } },
      side: piece.double ? DoubleSide : FrontSide, transparent: true, premultipliedAlpha: true, depthWrite: kind > 0,
    }))));
    const g = own(new BufferGeometry()), points = new BufferAttribute(new Float32Array(piece.count * 3), 3);
    g.setAttribute("position", points);
    g.setAttribute("draw", new BufferAttribute(piece.draw, 2));
    g.setAttribute("tile", new BufferAttribute(piece.tile, 2));
    g.setIndex(new BufferAttribute(piece.index, 1));
    const mesh = new Mesh(g, material);
    mesh.frustumCulled = false;
    mesh.renderOrder = order;
    model.add(mesh);
    pieces.push({ piece, points });
  });
  // Wer hinter dem Brunnen steht, wird vor ihm gezeichnet: Ausschnitte schreiben keine Tiefe.
  const basin = pieces.findIndex(({ piece }) => piece.name === "fountain") - 0.5;
  const figures = people.map((person) => {
    const g = own(new BufferGeometry()), points = new BufferAttribute(new Float32Array(12), 3), rise = { value: -1 };
    g.setAttribute("position", points);
    g.setAttribute("draw", new BufferAttribute(new Float32Array(CORNERS.flat()), 2));
    g.setAttribute("tile", new BufferAttribute(new Float32Array(8), 2));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const mesh = new Mesh(g, own(new ShaderMaterial({
      vertexShader: VERTEX, fragmentShader: FRAGMENT, defines: { KIND: 4, LOOP: "0." },
      uniforms: { ...shared, rise, map: { value: own(texture(person.plate.image)) }, pattern: { value: dome }, box: { value: new Vector4(...person.plate.box) } },
      side: DoubleSide, transparent: true, premultipliedAlpha: true, depthWrite: false,
    })));
    mesh.frustumCulled = false;
    mesh.renderOrder = person.at[2] < FOUNTAIN.z ? basin : pieces.length;
    model.add(mesh);
    return { person, mesh, points, rise };
  });
  const cover = { value: 1 }, night = new Mesh(own(new PlaneGeometry(2, 2)), own(new ShaderMaterial({
    vertexShader: FULL, fragmentShader: BACK, uniforms: { cover }, transparent: true, premultipliedAlpha: true, depthTest: false, depthWrite: false,
  })));
  night.frustumCulled = false;
  night.renderOrder = -1;
  scene.add(night);

  const seeds = new Float32Array(420 * 4);
  let last = 1;
  // Fester Zufall: Jede Auffaltung sieht gleich aus, auch im Test.
  const random = () => (last = (last * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < seeds.length; i += 4) seeds.set([random() * 13 - 0.5, random(), random() * 11, random()], i);
  const motes = own(new BufferGeometry());
  motes.setAttribute("position", new BufferAttribute(new Float32Array(420 * 3), 3));
  motes.setAttribute("seed", new BufferAttribute(seeds, 4));
  const dust = new Points(motes, own(new ShaderMaterial({ vertexShader: DUST, fragmentShader: SPARK, uniforms: shared, transparent: true, premultipliedAlpha: true, depthWrite: false })));
  dust.frustumCulled = false;
  dust.renderOrder = 900;
  model.add(dust);
  const edge = new Mesh(night.geometry, own(new ShaderMaterial({ vertexShader: FULL, fragmentShader: EDGE, uniforms: shared, transparent: true, depthTest: false, depthWrite: false })));
  edge.frustumCulled = false;
  edge.renderOrder = 901;
  scene.add(edge);

  let size = "";
  return {
    canvas,
    render(pose, time, camera, pixels) {
      const width = canvas.clientWidth || playArea.now.width, height = canvas.clientHeight || playArea.now.height, ratio = Math.min(devicePixelRatio, Math.max(1920, pixels) / width);
      if (size !== `${width}x${height}x${ratio}`) { size = `${width}x${height}x${ratio}`; renderer.setPixelRatio(ratio); renderer.setSize(width, height, false); }
      for (const { piece, points } of pieces) { piece.place(pose, points.array as Float32Array); points.needsUpdate = true; }
      camera.updateMatrixWorld();
      const eye = model.worldToLocal(view.position.setFromMatrixPosition(camera.matrixWorld)).toArray() as unknown as V3;
      for (const { person, mesh, points, rise } of figures) {
        mesh.visible = pose.people > 0 && pose.alive < 1;
        points.set(standing(person, pose, eye).flat());
        points.needsUpdate = true;
        rise.value = person.at[1] + riseOf(pose, person.height);
      }
      shared.wave.value = pose.wave;
      shared.solid.value = Math.max(pose.fold, pose.bend);
      shared.time.value = time;
      shared.clip.value = 6.02 + 30 * (1 - pose.bend);
      cover.value = pose.wave > OPENS ? 0 : 1;
      // Sicht der Spielkamera, aber mit der Tiefe von WebGL: Der andere Renderer rechnet 0 bis 1.
      view.position.setFromMatrixPosition(camera.matrixWorld);
      view.quaternion.setFromRotationMatrix(camera.matrixWorld);
      view.near = 0.1; view.far = 90; view.fov = camera.fov; view.aspect = camera.aspect;
      view.updateProjectionMatrix();
      renderer.render(scene, view);
    },
    async fade(sec) { await canvas.animate({ opacity: [1, 0] }, { duration: sec * 1000, easing: "ease-in-out", fill: "forwards" }).finished; },
    dispose() {
      canvas.remove();
      // Das Freigeben kostet einige Millisekunden. Nicht gerade dann, wenn das Kapitel beginnt.
      setTimeout(free, 1500);
    },
  };
  function free() {
    for (const x of trash) x.dispose();
    for (const image of [drawing.domeTile, drawing.wallTile, ...[...drawing.plates.values(), ...people.map((p) => p.plate)].map((p) => p.image)]) image.close();
    renderer.dispose();
    renderer.forceContextLoss();
  }
}
