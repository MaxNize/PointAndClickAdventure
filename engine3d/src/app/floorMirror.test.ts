// Welcher Boden spiegelt und was im Spiegelbild fehlt.
import assert from "node:assert/strict";
import test from "node:test";
import { BoxGeometry, Group, Mesh, MeshBasicNodeMaterial, Scene } from "three/webgpu";
import type { FloorSource } from "../render/floorMirror.ts";
import type { FloorMap } from "../render/floorMap.ts";
import type { Stage, StageRoom } from "../world/stage.ts";
import { createRoomFrame } from "../world/roomFrame.ts";
import { worlds } from "../world/testWorld.ts";
import { createFloorMirror } from "./floorMirror.ts";

const box = (size: number, y: number) => { const m = new Mesh(new BoxGeometry(size, size, size), new MeshBasicNodeMaterial()); m.position.y = y; return m; };

function setup(reflect?: "alles") {
  const scene = new Scene(), parts = { shell: box(8, 3), table: box(1, 0.5), lamp: box(0.4, 3), coin: box(0.05, 0.02) };
  const rooms = new Map(["foyer", "galerie"].map((id) => {
    const world = { ...worlds.get(id)!, floor: id === "foyer" && reflect ? { polish: 1, reflect } : undefined }, group = new Group();
    if (id === "foyer") group.add(...Object.values(parts)); else group.visible = false;
    scene.add(group);
    return [id, { id, world, group, frame: createRoomFrame(world.frame), asset: (a: string) => (a === `${id}-huelle` ? { root: parts.shell } : undefined) }];
  }));
  scene.updateMatrixWorld(true);
  const stage = { scene, rooms, active: rooms.get("foyer") } as unknown as Stage;
  let source: FloorSource | undefined;
  return { stage, scene, rooms, parts, update: createFloorMirror(stage, { setFloor: (s) => { source = s; } }), source: () => source };
}
const missing = ({ parts, source }: ReturnType<typeof setup>) => Object.entries(parts).filter(([, p]) => source()!.skip().includes(p)).map(([name]) => name);

test("FA-E-33: Ohne `reflect` spiegelt kein Boden", () => { const s = setup(); s.update(); assert.equal(s.source(), undefined); });

test("FA-E-33: Der Boden spiegelt, solange man ihn sieht, auch auf der Fahrt in den Nachbarraum", () => {
  const s = setup("alles"), [foyer, galerie] = [s.rooms.get("foyer")!, s.rooms.get("galerie")!], enter = (room: unknown) => { (s.stage as { active: unknown }).active = room; };
  s.update();
  assert.ok(s.source());
  galerie.group.visible = true; enter(galerie); s.update();
  assert.ok(s.source());
  foyer.group.visible = false; s.update();
  assert.equal(s.source(), undefined);
});

test("FA-E-33: Kleinteile fehlen im Spiegelbild, der Rest des Raums steht darin", () => {
  const s = setup("alles");
  s.update();
  assert.deepEqual(missing(s), ["coin"]);
});

test("FA-E-33: Spiegelt der Boden nicht mehr, hält er keine Netze fest, und ein neu gebauter Raum bekommt einen eigenen Boden mit demselben Bild der Fläche", () => {
  const s = setup("alles"), foyer = s.rooms.get("foyer")!;
  s.update();
  const before = s.source()!;
  assert.ok(before.skip().includes(s.parts.coin));
  foyer.group.visible = false; s.update();
  s.scene.remove(foyer.group);
  assert.deepEqual(before.skip(), [], "sucht neu, statt die alte Liste zu behalten");
  const again = { ...foyer, group: new Group() };
  s.scene.add(again.group);
  s.rooms.set("foyer", again); (s.stage as { active: unknown }).active = again; s.update();
  assert.ok(s.source() && s.source() !== before);
  assert.equal(s.source()!.area.image, before.area.image, "sonst bleibt mit jedem Besuch ein Bild auf der Grafikkarte");
});

test("FA-E-42: Jeder Raum hat seine eigene Nässekarte, sie wechselt mit dem Boden und ist nach `undefined` weg", () => {
  const s = setup("alles"), [foyer, galerie] = [s.rooms.get("foyer")!, s.rooms.get("galerie")!] as unknown as [StageRoom, StageRoom], mirror = s.update, map = { matt: 0.4 } as FloorMap, other = { matt: 0.2 } as FloorMap;
  mirror.set(foyer, map); mirror.set(galerie, other); mirror();
  assert.equal(s.source()!.map!(), map);
  Object.assign(galerie.world, { floor: { polish: 1, reflect: "alles" } }); galerie.group.visible = true; (s.stage as { active: unknown }).active = galerie; mirror();
  assert.equal(s.source()!.map!(), other);
  mirror.set(galerie, undefined);
  assert.equal(s.source()!.map!(), undefined);
});
