// Welcher Boden spiegelt und was im Spiegelbild fehlt.
import assert from "node:assert/strict";
import test from "node:test";
import { BoxGeometry, Group, Mesh, MeshBasicNodeMaterial, Scene } from "three/webgpu";
import type { FloorSource } from "../render/floorMirror.ts";
import type { Stage } from "../world/stage.ts";
import { createRoomFrame } from "../world/roomFrame.ts";
import { worlds } from "../world/testWorld.ts";
import { createFloorMirror } from "./floorMirror.ts";

const box = (size: number, y: number, transparent = false) => { const m = new Mesh(new BoxGeometry(size, size, size), new MeshBasicNodeMaterial({ transparent })); m.position.y = y; return m; };

function setup(reflect?: "alles" | "figuren") {
  const scene = new Scene(), parts = { shell: box(8, 3), table: box(1, 0.5), lamp: box(0.4, 3), glass: box(0.5, 0.25, true), coin: box(0.05, 0.02) };
  const rooms = new Map(["foyer", "galerie"].map((id) => {
    const world = { ...worlds.get(id)!, floor: id === "foyer" && reflect ? { polish: 1, reflect } : undefined }, group = new Group();
    if (id === "foyer") group.add(...Object.values(parts)); else group.visible = false;
    scene.add(group);
    return [id, { id, world, group, frame: createRoomFrame(world.frame), asset: (a: string) => (a === `${id}-huelle` ? { root: parts.shell } : undefined) }];
  }));
  scene.updateMatrixWorld(true);
  const stage = { scene, rooms, active: rooms.get("foyer") } as unknown as Stage;
  let source: FloorSource | undefined;
  return { stage, rooms, parts, update: createFloorMirror(stage, { setFloor: (s) => { source = s; } }), source: () => source };
}
const missing = ({ parts, source }: ReturnType<typeof setup>) => Object.entries(parts).filter(([, p]) => source()!.skip().includes(p)).map(([name]) => name);

test("FA-E-33: Ohne `reflect` spiegelt kein Boden", () => { const s = setup(); s.update(); assert.equal(s.source(), undefined); });

test("FA-E-33: Der Boden spiegelt, solange man ihn sieht, auch auf der Fahrt in den Nachbarraum", () => {
  const s = setup("alles"), [foyer, galerie] = [s.rooms.get("foyer")!, s.rooms.get("galerie")!], enter = (room: unknown) => { (s.stage as { active: unknown }).active = room; };
  s.update();
  assert.equal(s.source()!.whole, true);
  galerie.group.visible = true; enter(galerie); s.update();
  assert.ok(s.source());
  foyer.group.visible = false; s.update();
  assert.equal(s.source(), undefined);
});

test("FA-E-33: Durchsichtiges und Kleinteile fehlen im Spiegelbild, bei „figuren“ auch Hülle und Lampen", () => {
  const all = setup("alles"), some = setup("figuren");
  all.update(); some.update();
  assert.deepEqual(missing(all), ["glass", "coin"]);
  assert.deepEqual(missing(some), ["shell", "lamp", "glass", "coin"]);
});
