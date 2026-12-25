// Ein Gegenstand, der im Raum liegt: die GLB oder ihr Graukasten, dazu sein Klickkörper.
import { BoxGeometry, Group } from "three/webgpu";
import type { Entry } from "./actorTypes.ts";
import { copyAsset, type LoadedAsset } from "./assets.ts";
import { holdGeometry } from "./freeRoom.ts";
import { targetBody } from "./greyAsset.ts";
import { itemBox } from "./greybox.ts";
import { createGreyKit } from "./greyKit.ts";
import { restHeight } from "./greyRoom.ts";
import type { RoomPlan, Stage } from "./stage.ts";

type Size = [number, number, number];

function greyItem([width, height]: Size, label: string): Group {
  const k = createGreyKit(), grey = new Group();
  grey.add(k.cylinder(width / 2, height * 0.62, [0, height * 0.31, 0], "red"), k.cylinder(0.022, height * 0.4, [0, height * 0.8, 0], "gold"));
  return grey.add(k.label(label, 0.09, [0, height + 0.09, 0], { opacity: 0.85 }));
}

/** `asset` bleibt, wie es geladen wurde: Hingestellt wird eine Kopie, der Raum kann also wiederkommen. */
export function createItemEntry(stage: Stage, room: RoomPlan, { item, x, y }: { item: string; x: number; y: number }, { asset, name = item }: { asset: LoadedAsset | undefined; name: string | undefined }): Entry {
  const holder = new Group(), box = itemBox(room.id, item);
  const size: Size = box ? [box.max[0] - box.min[0], box.max[1] - box.min[1], box.max[2] - box.min[2]] : [0.2, 0.2, 0.2];
  holder.add(asset ? copyAsset(asset).root : greyItem(size, name));
  stage.prepare(holder, "shared");
  // Kleine Dinge bekommen ringsum 8 cm, sonst sind sie aus der Standardkamera schwer zu treffen.
  const body = targetBody(new BoxGeometry(size[0] + 0.16, size[1] + 0.12, size[2] + 0.16), item);
  body.position.y = size[1] / 2 + 0.02;
  holder.add(body);
  holder.position.copy(room.frame.toWorld([x, y], box?.min[1] ?? restHeight(room.world, [x, y])));
  // Auch ohne GLB: Die Schrift zeigt nach vorn zur Standardkamera, und der Kasten hat die Maße des Raums.
  holder.rotation.y = room.frame.yawOf("front");
  return { key: `gegenstand-${item}`, room: room.id, root: holder, held: holdGeometry(holder), bubble: size[1], eyes: size[1] / 2, target: body, place: (p) => { holder.position.copy(p.position); }, setActivity() {}, lookAt() {}, turnTo() {}, update() {} };
}
