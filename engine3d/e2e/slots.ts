// Prüfseite für tools/check/steps/lampenplaetze.mjs: Geben feste Plätze (features/light/slots.ts) dasselbe Bild wie die
// Lampen, für die sie stehen? Jeder Raum mit eigenem Licht auf einer kleinen Bühne, dazu eine zweite Lampe mit Schatten.
import { BoxGeometry, DataUtils, Group, HalfFloatType, Mesh, PerspectiveCamera, PlaneGeometry, RenderTarget, Scene, SphereGeometry, Vector3, WebGPURenderer, type Light, type SpotLight } from "three/webgpu";
import { float, lights as lightsNode, mrt, normalView, output, vec3, vec4 } from "three/tsl";
import { buildLight, createSlotRig } from "../src/features/light/rig.ts";
import { lightRooms } from "../src/features/light/rooms.ts";
import { roomLamps } from "../src/features/light/seats.ts";
import type { LightSpec } from "../src/features/light/values.ts";
import { RoomMaterial } from "../src/materials/roomMaterial.ts";
import { composeRooms } from "../src/world/room3d.ts";
import { readWorldFiles } from "../src/world/worldFiles.ts";
import { nextFrame } from "./frames.ts";

const SIZE = 256;
/** `most`: größter Abstand in Stufen von 255 je Farbwert, `near`: Gegenprobe mit einer Sonne auf 50 m, `second`: was die zweite Lampe ändert */
export type SlotCheck = { room: string; most: number; near?: number; second: number };

const byte = (half: number) => { const x = Math.min(1, Math.max(0, DataUtils.fromHalfFloat(half))); return 255 * (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055); };
const apart = (a: Uint16Array, b: Uint16Array) => { let most = 0; for (let i = 0; i < a.length; i++) if (i % 4 !== 3) most = Math.max(most, Math.abs(byte(a[i]!) - byte(b[i]!))); return most; };

export async function compareSlots(forceWebGL: boolean): Promise<SlotCheck[]> {
  const renderer = new WebGPURenderer({ forceWebGL }), target = new RenderTarget(SIZE, SIZE, { type: HalfFloatType, count: 2 }), out: SlotCheck[] = [];
  target.textures[0]!.name = "output"; target.textures[1]!.name = "normal";
  await renderer.init();
  renderer.shadowMap.enabled = true;
  renderer.setMRT(mrt({ output, normal: vec4(normalView, 1) }));
  for (const values of lightRooms(composeRooms(readWorldFiles()).rooms)) {
    const main = roomLamps(values, true).find((l) => l.shadow)!, [x, , z] = main.target ?? [5, 0, 2], near: [number, number, number] = [x - 2, 3, z + 1.5];
    // Rot und schwach genug, dass kein Farbwert über 1 geht: Dort sähe der Vergleich nichts.
    const second: LightSpec = { name: "zweite", type: "spot", position: near, target: [x + 0.4, 0, z], color: 0xff4020, intensity: 9, range: 9, angle: 30, soft: 0.5, shadow: true };
    const gain = main.type === "sun" ? 1.6 / main.intensity : 9 / main.intensity, dim = (s: LightSpec) => (s === main ? { ...s, intensity: s.intensity * gain } : s);
    // Hat der Raum schon eine zweite Lampe mit Schatten (Warnlampe), nimmt die Prüflampe ihren Platz ein. Ihr Ort steht erst in der GLB.
    const lit = { ...values, lights: [...values.lights.filter((l) => !l.shadow || l === main).map(dim), second] }, rig = createSlotRig(lit), free = roomLamps(lit, true).map((s) => buildLight(s));
    const shoot = async (lights: readonly Light[], lenders?: Group) => {
      const scene = new Scene(), camera = new PerspectiveCamera(42, 1, 0.1, 60), lamps = new Group(), material = new RoomMaterial();
      Object.assign(material, { colorNode: vec3(0.7, 0.6, 0.5), roughnessNode: float(0.5), metalnessNode: float(0.1), lightsNode: lightsNode([...lights]) });
      const put = (mesh: Mesh, ...at: [number, number, number]) => { mesh.position.set(...at); mesh.castShadow = mesh.receiveShadow = true; scene.add(mesh); return mesh; };
      put(new Mesh(new PlaneGeometry(9, 9), material), x, 0, z).rotation.x = -Math.PI / 2;
      put(new Mesh(new SphereGeometry(0.45, 32, 24), material), x - 0.7, 0.8, z);
      put(new Mesh(new BoxGeometry(0.5, 1.4, 0.5), material), x + 0.7, 0.7, z + 0.2);
      camera.position.set(x, 3, z + 6); camera.lookAt(new Vector3(x, 0.5, z));
      lamps.add(...lights.flatMap((l) => ("target" in l ? [l, l.target as Light] : [l])), ...(lenders ? [lenders] : []));
      lamps.updateMatrixWorld(true);
      for (let i = 0; i < 2; i++) { nextFrame(renderer); renderer.setRenderTarget(target); renderer.render(scene, camera); }
      const image = (await renderer.readRenderTargetPixelsAsync(target, 0, 0, SIZE, SIZE) as Uint16Array).slice();
      material.dispose();
      return image;
    };
    const wanted = await shoot(free), got = await shoot(rig.room, rig.lenders), [first, other] = rig.room as readonly SpotLight[];
    const check: SlotCheck = { room: values.room, most: apart(got, wanted), second: 0 };
    if (main.type === "sun") {
      const at = first!.position.clone();
      first!.position.sub(first!.target.position).setLength(50).add(first!.target.position);
      check.near = apart(await shoot(rig.room, rig.lenders), wanted);
      first!.position.copy(at);
    }
    other!.intensity = 0;
    check.second = apart(await shoot(rig.room, rig.lenders), got);
    out.push(check);
  }
  renderer.dispose();
  return out;
}
