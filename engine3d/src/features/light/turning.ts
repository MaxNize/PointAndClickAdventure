// Drehende Lampen (`rotate` in lights.json): Das Ziel läuft auf einem Kreis um die Senkrechte durch die Lampe, im Takt der
// genannten Bewegung. Der Spiegel in der GLB und sein Lichtkegel zeigen so immer in dieselbe Richtung.
import { Vector3 } from "three/webgpu";
import type { RoomDrives } from "../../world/drives.ts";
import type { RoomLight } from "./values.ts";

type Room = { group: { visible: boolean }; drives: Pick<RoomDrives, "turns" | "lightLevel"> };

/** `rooms` nach `placeLamps`, also mit fertigen Lagen. `aim` bekommt das Ziel raumlokal. */
export function createTurning(rooms: readonly RoomLight[], room: (id: string) => Room, aim: (room: string, name: string, target: Vector3) => void): { update(): void } {
  const lamps = rooms.flatMap((v) => v.lights.flatMap(({ name, rotate, position, target }) => (rotate !== undefined && target ? [{ id: v.room, name, rotate, at: new Vector3(...position), arm: new Vector3(...target).sub(new Vector3(...position)), turns: 0 }] : [])));
  const UP = new Vector3(0, 1, 0), to = new Vector3();
  return {
    update() {
      for (const lamp of lamps) {
        const { group, drives } = room(lamp.id);
        if (!group.visible || drives.lightLevel(lamp.name) <= 0) continue;
        const turns = drives.turns(lamp.rotate);
        if (turns === lamp.turns) continue;
        lamp.turns = turns;
        aim(lamp.id, lamp.name, to.copy(lamp.arm).applyAxisAngle(UP, (turns % 1) * 2 * Math.PI).add(lamp.at));
      }
    },
  };
}
