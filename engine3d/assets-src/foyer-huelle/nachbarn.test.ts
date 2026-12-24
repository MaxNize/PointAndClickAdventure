// Bei der Türfahrt stehen Rotunde und Saal zugleich im Bild. Was ein Saal vor die Rotundenwand schiebt, steht dann als
// schwarzer Fleck darauf. Jede Saalhülle muss deshalb hinter der Rotundenwand enden, auch hinter ihren Fugen.
import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { Matrix4, Mesh, Vector3 } from "three";
import type { AssetDef } from "../kit/types.ts";
import type { V2 } from "../kit/solid.ts";
import { createKit } from "../kit/index.ts";
import { DOOR, DOORS, GATE, MIDDLE, PLANE, RADIUS } from "./plan.ts";

/** Fugen sind 14 mm tief, dazu 6 mm Luft. Hinter den ebenen Feldern an Türen und Tor genügen 10 mm. */
const ROUND = RADIUS + 0.02, FLAT = PLANE + 0.01;
const FIELDS: V2[] = [...DOORS.map((deg): V2 => [deg, DOOR.field]), [0, GATE.field]];

type Placed = { id: string; at: [number, number]; rotationY: number };
const placed = (room: string, id: string): Matrix4 => {
  const { at, rotationY } = (JSON.parse(fs.readFileSync(`world3d/${room}/base.json`, "utf8")) as { assets: Placed[] }).assets.find((a) => a.id === id)!;
  return new Matrix4().makeTranslation(at[0] * 0.005, 0, at[1] * 0.005).multiply(new Matrix4().makeRotationY((rotationY * Math.PI) / 180));
};

/** Abstand der Raumachse von einem Dreieck im Grundriss, von oben gesehen. */
function fromAxis(t: readonly V2[]): number {
  const turn = t.map(([ax, az], i) => { const [bx, bz] = t[(i + 1) % 3]!; return ax * bz - az * bx; });
  if (turn.every((v) => v > 0) || turn.every((v) => v < 0)) return 0;
  return Math.min(...t.map(([ax, az], i) => { const [bx, bz] = t[(i + 1) % 3]!, [dx, dz] = [bx - ax, bz - az], k = Math.min(1, Math.max(0, -(ax * dx + az * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(ax + k * dx, az + k * dz); }));
}
/** Kleinster Abstand der Achse von dem Teil, der vor dem ebenen Feld liegt, senkrecht zum Feld gemessen. */
function fromField(t: readonly V2[], deg: number, half: number): number {
  const a = (deg * Math.PI) / 180, local = t.map(([x, z]): V2 => [x * Math.cos(a) + z * Math.sin(a), x * Math.sin(a) - z * Math.cos(a)]), out: number[] = [];
  local.forEach(([x0, d0], i) => {
    const [x1, d1] = local[(i + 1) % 3]!;
    if (Math.abs(x0) <= half) out.push(d0);
    for (const edge of [-half, half]) if ((x0 - edge) * (x1 - edge) < 0) out.push(d0 + ((d1 - d0) * (edge - x0)) / (x1 - x0));
  });
  // Die Wand gegenüber liegt auf der anderen Seite der Achse
  return Math.min(Infinity, ...out.filter((d) => d > 0));
}

for (const hall of ["galerie", "werkstatt", "buehne", "maschinenraum"]) {
  test(`FA-E-32: ${hall}-huelle endet hinter der Rotundenwand`, async () => {
    const { default: def } = (await import(`../${hall}-huelle/index.ts`)) as { default: AssetDef }, root = await def.build(createKit(def.id).kit), v = new Vector3(), inside = new Map<string, { depth: number; text: string }>();
    root.updateMatrixWorld(true);
    const toFoyer = placed("foyer", `tuer-${hall}`).multiply(placed(hall, `tuer-${hall}`).invert());
    root.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      const p = o.geometry.attributes.position, index = o.geometry.index!, m = toFoyer.clone().multiply(o.matrixWorld), what = String((o.material as { name: string }).name);
      for (let i = 0; i < index.count; i += 3) {
        const points = [0, 1, 2].map((k) => v.fromBufferAttribute(p, index.getX(i + k)).applyMatrix4(m).toArray()), flat = points.map(([x, , z]): V2 => [x - MIDDLE[0], z - MIDDLE[1]]);
        const depth = Math.max(ROUND - fromAxis(flat), ...FIELDS.map(([deg, half]) => FLAT - fromField(flat, deg, half)));
        if (depth > (inside.get(what)?.depth ?? 0)) inside.set(what, { depth, text: `${what}: ${(depth * 100).toFixed(1)} cm zu weit vorn, Dreieck ${points.map((q) => q.map((c) => c.toFixed(2)).join("/")).join("  ")}` });
      }
    });
    assert.deepEqual([...inside.values()].map(({ text }) => text), []);
  });
}
