// Einfaches warmes Licht für den Graukasten. features/light ersetzt es über `stage.setLights` (features/light).
import { DirectionalLight, HemisphereLight, PointLight, SpotLight, type Light, type Object3D } from "three/webgpu";
import { DEFAULT_OUTLINE } from "./roomShape.ts";
import { METERS_PER_UNIT } from "./roomFrame.ts";
import { followed, standardView } from "./standardView.ts";
import type { Room3D } from "./schema.ts";
import type { LightGroup } from "./stage.ts";

type At = [number, number, number];

/** Lichter je Raum, alle raumlokal. Figuren und Türen (`shared`) beleuchtet features/light. */
export function createGreyLights(rooms: Iterable<Room3D>): Map<LightGroup, Light[]> {
  const put = <T extends Light>(light: T, at: At, target?: At): T => {
    light.position.set(...at);
    if (target) (light as unknown as { target: Object3D }).target.position.set(...target);
    return light;
  };
  const sun = put(new DirectionalLight(0xffa766, 4.2), [3.1, 7.4, -5.2], [5.2, 0, 2.7]);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 5, bottom: -5, near: 1, far: 16 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.02;
  const lamp = put(new SpotLight(0xffc386, 95, 9, 1.05, 0.7, 2), [5.05, 3.3, 1.7], [5.05, 0, 2.2]);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(1024, 1024);
  lamp.shadow.bias = -0.0008;
  const own: Record<string, Light[]> = {
    werkstatt: [
      new HemisphereLight(0xffe2c8, 0x6e5a58, 1.35), sun,
      put(new PointLight(0xffc490, 14, 9, 1.8), [7.4, 3.1, 2.9]), put(new PointLight(0xffbc88, 10, 8, 1.8), [1.9, 2.9, 2.7]),
    ],
    maschinenraum: [
      new HemisphereLight(0xffdcc4, 0x665658, 1.3), lamp,
      put(new PointLight(0xff7a3a, 9, 6, 1.8), [1.8, 1.1, 2.9]), put(new PointLight(0xffb27a, 12, 8, 1.8), [8, 2.9, 2.7]),
    ],
  };
  /** Räume ohne eigenes Licht: ein Kegel über der Mitte, zwei Lampen, alles nach der Größe des Raums */
  const simple = ({ frame, cameras }: Room3D): Light[] => {
    const { target } = followed(standardView({ cameras })), xs = (frame.outline ?? DEFAULT_OUTLINE).map((p) => p[0] * METERS_PER_UNIT), width = Math.max(...xs) - Math.min(...xs), h = Math.min(frame.height, 6);
    const cone = put(new SpotLight(0xffc386, 30 * h * h, h * 4, 0.95, 0.8, 2), [target[0], h * 0.96, target[2] + 1], [target[0], 0, target[2] + 1]);
    cone.castShadow = true;
    cone.shadow.mapSize.set(1024, 1024);
    cone.shadow.bias = -0.0008;
    return [new HemisphereLight(0xffe2c8, 0x6e5a58, 1.35), cone, ...[-1, 1].map((s) => put(new PointLight(0xffbc88, 20, 12, 1.8), [target[0] + (s * width) / 3, h * 0.6, target[2] + 3]))];
  };
  return new Map([...rooms].map((r) => [r.id, own[r.id] ?? simple(r)] as [string, Light[]]));
}
