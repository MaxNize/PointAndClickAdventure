import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { AnimationMixer, type Mesh, type Object3D, Vector3 } from "three";
import { createKit, type V2 } from "../kit/index.ts";
import { sealOutline } from "../siegel/seal.ts";
import siegeltafel from "./index.ts";
import { channel, CLICK, HALLS, HOLLOW, hollowX, PANEL, SEAL_R } from "./plan.ts";

const { kit } = createKit("siegeltafel");
const root = (await siegeltafel.build(kit)) as Object3D, clips = siegeltafel.clips!(root, kit);
const world = JSON.parse(fs.readFileSync(new URL("../../world3d/foyer/tor.json", import.meta.url), "utf8")) as { parts: Record<string, { drives: Record<string, unknown>[] }> };
const node = (name: string): Object3D => { let hit: Object3D | undefined; root.traverse((o) => { if ([o.name, o.userData.name].includes(name)) hit = o; }); assert.ok(hit, name); return hit; };
/** Kurz vor dem Ende: Genau dort springt der Mixer auf den Anfang. */
const END = CLICK.duration - 1e-6;
const within = (ring: V2[], [x, y]: V2) => ring.reduce((odd, [ax, ay], i) => { const [bx, by] = ring[(i + 1) % ring.length]; return ay > y !== by > y && x < ax + ((y - ay) * (bx - ax)) / (by - ay) ? !odd : odd; }, false);
function points(top: Object3D): Vector3[] {
  const out: Vector3[] = [];
  root.updateMatrixWorld(true);
  top.traverse((o) => { const p = (o as Mesh).geometry?.attributes.position; if (p) for (let i = 0; i < p.count; i++) out.push(new Vector3().fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld)); });
  return out;
}

test("FA-E-32: Siegeltafel: Siegel fliegt frei heran, passt samt Bändern in seine Mulde und liegt am Ende in Ruhe", () => {
  const rims = [sealOutline(SEAL_R, { per: 3, grow: HOLLOW.air }), channel(-1), channel(1)];
  HALLS.forEach((hall, i) => {
    const mixer = new AnimationMixer(root), clip = clips.find((c) => c.name === `einrasten-${hall}`);
    assert.equal(clip?.duration, CLICK.duration);
    mixer.clipAction(clip).play();
    const run = node(`lauf-${hall}`);
    for (let t = 0; t <= CLICK.duration + 0.001; t += 0.02) {
      mixer.setTime(Math.min(t, END));
      for (const p of points(run)) if (p.z < PANEL.front - 0.001) {
        const local: V2 = [p.x - hollowX(i), p.y - HOLLOW.y], where = `${hall} bei ${t.toFixed(2)} s: ${p.toArray().map((v) => v.toFixed(3)).join("/")}`;
        assert.ok(rims.some((r) => within(r, local)), `steckt im Holz, ${where}`);
        assert.ok(p.z > HOLLOW.floor, `steckt im Grund, ${where}`);
      }
    }
    mixer.setTime(END);
    assert.ok(run.position.length() < 1e-4 && Math.abs(run.quaternion.w) > 0.99999, `${hall} ruht nicht`);
    mixer.setTime(0);
    assert.ok(run.position.z > 1, `${hall} startet nicht im Raum`);
    mixer.stopAllAction();
  });
});

test("FA-E-32: Siegeltafel: Jedes Siegel zeigt und bewegt nur sich selbst, der Glanz ist ohne alle vier aus", () => {
  for (const hall of HALLS) {
    const { drives } = world.parts[`siegel-${hall}`];
    assert.deepEqual(drives.filter((d) => d.do === "show" || d.do === "clip"), [{ do: "show", node: `part:siegel-${hall}` }, { do: "clip", asset: "siegeltafel", clip: `einrasten-${hall}`, mode: "hold" }]);
    assert.deepEqual(clips.find((c) => c.name === `einrasten-${hall}`)?.tracks.map((t) => t.name.split(".")[0]).filter((n, k, a) => a.indexOf(n) === k), [`lauf-${hall}`, `feder-${hall}`]);
  }
  const glow = world.parts["tafel-glanz"].drives.find((d) => d.do === "glow");
  assert.ok(glow?.node === "part:tafel-glanz" && glow.off === 0 && (glow.on as number) >= 1);
});
