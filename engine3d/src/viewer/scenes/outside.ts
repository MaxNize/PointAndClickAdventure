// Was man durchs Fenster sieht und was im Licht schwebt: Abendhimmel, Stadt in drei Tiefen, Staub in der Lichtbahn.
// Vorläufig, nur für die Stilprobe. Die richtige Stadt steht im Bogenfenster.
import { Color, DoubleSide, Group, InstancedMesh, Mesh, MeshBasicNodeMaterial, PlaneGeometry, Shape, ShapeGeometry, SpriteNodeMaterial, type DirectionalLight, Vector3, AdditiveBlending } from "three/webgpu";
import { color, float, hash, instanceIndex, mix, mx_fractal_noise_float, positionWorld, smoothstep, uniform, uv, vec3 } from "three/tsl";

type V2 = [number, number];
/** Dächer als Umriss: [x, Traufe, First] je Haus, dazu Türme. */
function roofs(from: number, to: number, base: number, seed: number, low: number, high: number): Shape {
  let n = seed;
  const random = () => { n = (Math.imul(n, 1103515245) + 12345) >>> 0; return (n >>> 8) / 16777216; };
  const p: V2[] = [[from, base - 2]];
  for (let x = from; x < to;) {
    const w = 0.5 + random() * 0.9, h = base + low + random() * (high - low), kind = random();
    if (kind < 0.55) p.push([x, h], [x + w / 2, h + w * 0.34], [x + w, h]);
    else if (kind < 0.8) p.push([x, h], [x, h + 0.12], [x + w * 0.2, h + 0.12], [x + w * 0.2, h], [x + w, h]);
    else p.push([x, h - 0.1], [x + w * 0.35, h + 0.1], [x + w, h + 0.1]);
    x += w;
  }
  p.push([to, base - 2]);
  return new Shape(p.map(([x, y]) => new Vector3(x, y) as never));
}

export function createOutside(): Group {
  const root = new Group(), add = (g: PlaneGeometry | ShapeGeometry, m: MeshBasicNodeMaterial, z: number) => { const mesh = new Mesh(g, m); mesh.position.z = z; root.add(mesh); return mesh; };
  const sky = new MeshBasicNodeMaterial(), up = smoothstep(2, 5.4, positionWorld.y), sun = positionWorld.xy.sub(vec3(5.15, 3.28, 0).xy).length();
  // Wolkenstreifen, flach gezogen und unten dichter
  const clouds = smoothstep(0.05, 0.5, mx_fractal_noise_float(vec3(positionWorld.x.mul(0.12).add(3), positionWorld.y.mul(0.75), 0.5), 3)).mul(smoothstep(11, 3, positionWorld.y));
  sky.colorNode = mix(mix(color(0xf08a4a), color(0xffcf8c), up), color(0xe8784e), clouds.mul(0.55)).mul(1.3).add(color(0xfff0c8).mul(smoothstep(0.42, 0.38, sun).mul(5))).add(color(0xffb868).mul(smoothstep(2.4, 0, sun).pow(2).mul(0.9)));
  add(new PlaneGeometry(70, 22), sky, -12).position.set(4.8, 11, -12);
  const layer = (shape: Shape, tint: number, power: number, z: number) => { const m = new MeshBasicNodeMaterial({ color: new Color(tint).multiplyScalar(power), side: DoubleSide }); return add(new ShapeGeometry(shape), m, z); };
  layer(roofs(-1, 9.4, 2.4, 77, 0.55, 1.05), 0xe0925e, 0.85, -10.5);
  layer(roofs(-1, 9.4, 2.3, 1234, 0.3, 0.75), 0xb05a44, 0.7, -7.5);
  const tower = new Shape(([[3.62, 0.3], [3.62, 3.5], [3.56, 3.5], [3.56, 3.58], [3.77, 4.02], [3.98, 3.58], [3.98, 3.5], [3.92, 3.5], [3.92, 0.3]] as V2[]).map(([x, y]) => new Vector3(x, y) as never));
  layer(tower, 0x8a4442, 0.7, -7.2);
  layer(roofs(-1, 9.4, 2.1, 4242, 0.38, 0.62), 0x6a3630, 0.62, -4.5);
  // Schreibt nur Tiefe: Die Lichtbahnen enden an der Scheibe. Sonst sammelt der Strahl draußen Dunst und das Fenster wird grau.
  const pane = new MeshBasicNodeMaterial({ colorWrite: false, transparent: true, depthWrite: true });
  add(new PlaneGeometry(2.7, 1.5), pane, -0.27).position.set(4.8, 3.15, -0.27);
  root.children.at(-1)!.renderOrder = -1;
  // Schattensprossen: breiter als die sichtbaren, damit das Licht in Bahnen fällt statt als ein Block.
  const dark = new MeshBasicNodeMaterial({ colorWrite: false, depthWrite: false, side: DoubleSide });
  for (const x of [-0.65, 0, 0.65]) { const bar = add(new PlaneGeometry(0.13, 1.6), dark, -0.36); bar.position.set(4.8 + x, 3.15, -0.36); bar.castShadow = true; }
  // Unsichtbares Dach vor der Bühne: Dort steht die Kamera. Ohne Schatten läge sie in der Sonne und sähe durch Dunst.
  const roof = add(new PlaneGeometry(30, 12), new MeshBasicNodeMaterial({ colorWrite: false, depthWrite: false, side: DoubleSide }), 0);
  roof.rotation.x = Math.PI / 2;
  roof.position.set(4.8, 4.62, 11.2);
  roof.castShadow = true;
  return root;
}

/** Staub, der nur dort aufleuchtet, wo die Sonne durchs Fenster fällt. */
export function createDust(sun: DirectionalLight, count = 900): { mesh: InstancedMesh; clock: { value: number } } {
  const d = sun.target.position.clone().sub(sun.position).normalize(), clock = uniform(0), m = new SpriteNodeMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending });
  const r = (n: number) => hash(instanceIndex.add(n * 7919)), drift = (n: number) => clock.mul(r(n).mul(0.05).add(0.02)).add(r(n + 3).mul(6.28)).sin().mul(0.12);
  const at = vec3(r(1).mul(6).add(3).add(drift(10)), r(2).mul(3.6).add(0.15).add(drift(11)), r(3).mul(4.6).add(0.1).add(drift(12)));
  const back = at.sub(vec3(d.x, d.y, d.z).mul(at.z.div(d.z))), inside = smoothstep(1.3, 1.1, back.x.sub(4.8).abs()).mul(smoothstep(2.45, 2.6, back.y)).mul(smoothstep(3.8, 3.5, back.y));
  m.positionNode = at;
  m.scaleNode = r(4).pow(4).mul(0.006).add(0.0028);
  m.colorNode = vec3(1, 0.72, 0.42).mul(inside).mul(r(5).pow(2).mul(0.9).add(0.12));
  m.opacityNode = smoothstep(0.5, 0.1, uv().sub(0.5).length()).mul(float(0.9));
  const mesh = new InstancedMesh(new PlaneGeometry(1, 1), m, count);
  mesh.frustumCulled = false;
  return { mesh, clock };
}
