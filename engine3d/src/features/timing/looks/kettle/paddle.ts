// Das Rührholz (FA-E-63), mit einem anderen Netz auch ein anderer Löffel (FA-E-64). Es steckt im Sud, der Stiel lehnt nach hinten rechts.
// Ein Treffer ist eine ruhige Runde, daneben stößt es an die Wand. Zwischen den Schlägen steht es still.
import { MathUtils, Mesh, Quaternion, Vector3, type BufferGeometry } from "three/webgpu";
import { LEVEL } from "./level.ts";

const { smootherstep, lerp } = MathUtils;
/** Dauer einer Runde und eines Stoßes (s) */
const ROUND = 0.75, KNOCK = 0.36, TAKE = 1.1;
/** Wo das Holz ruht und wo es gehalten wird (m um die Mitte des Kessels). Das untere Ende steckt im Sud. */
const TIP = new Vector3(0.2, LEVEL - 0.075, -0.13), GRIP = new Vector3(0.4, LEVEL + 0.72, -0.36);
/** So weit neben der Mitte rührt es ohne Pause (m), und so weit geht es beim Tausch am Stiel entlang hinaus. */
const EVEN = 0.195, OUT = 1.05;
const ANGLE = Math.atan2(TIP.z, TIP.x), WIDE = Math.hypot(TIP.x, TIP.z);

/** Enden des Stiels: die unterste und die oberste Ecke */
function endsOf(geometry: BufferGeometry): [Vector3, Vector3] {
  const p = geometry.getAttribute("position"), all = Array.from({ length: p.count }, (_, i) => new Vector3().fromBufferAttribute(p, i)).sort((a, b) => a.y - b.y);
  return [all[0]!, all.at(-1)!];
}
/** Zieht kurz an, läuft gleichmäßig und kurz aus */
const pull = (x: number) => { const e = 0.22, v = 1 / (1 - e); return x < e ? (v * x * x) / (2 * e) : x > 1 - e ? 1 - (v * (1 - x) ** 2) / (2 * e) : v * (x - e / 2); };

/** `angle`: Weg um den Kessel (rad), plus ist rechts herum. `out`: wie weit aus dem Sud gehoben, 0 bis 1 */
type Led = { angle: number; out: number };

export function createPaddle(model: Mesh) {
  const mesh = new Mesh(model.geometry, model.material), [low, high] = endsOf(model.geometry), own = high.clone().sub(low).normalize();
  mesh.name = "zeitspiel-holz"; mesh.castShadow = model.castShadow; mesh.receiveShadow = model.receiveShadow; Object.assign(mesh.userData, model.userData);
  const tip = new Vector3(), grip = new Vector3(), turn = new Quaternion(), dir = new Vector3();
  let held = 0, taken = false, round = 1, more = 0, knock = 1, led: Led | undefined;
  /** Runde beim Treffer oder Stoß an die Wand */
  const beat = (dt: number) => {
    if (round < 1) { round = Math.min(1, round + dt / ROUND); if (round === 1 && more) { more = 0; round = 0; } }
    knock = Math.min(1, knock + dt / KNOCK);
    const k = round < 1 ? pull(round) : 0, a = ANGLE + 2 * Math.PI * k, bump = knock < 1 ? Math.sin(Math.PI * Math.min(1, knock * 1.6)) * (1 - knock) : 0, r = WIDE - 0.07 * Math.sin(Math.PI * k) + 0.05 * bump;
    tip.set(r * Math.cos(a), TIP.y, r * Math.sin(a));
  };
  return {
    mesh,
    /** Nimmt es in die Hand oder lehnt es zurück */
    take(on: boolean) { taken = on; },
    stir() { if (round < 1) more = 1; else round = 0; },
    knock() { knock = 0; },
    /** Folgt ab jetzt diesem Weg, ohne Angabe wieder den Schlägen */
    lead(to?: Led) { led = to; },
    /** In der Hand oder auf dem Weg dorthin und zurück. Sonst zeigt der Raum sein eigenes. */
    get held() { return taken || held > 0; },
    update(dt: number, calm: boolean) {
      held = Math.min(1, Math.max(0, held + (taken ? dt : -dt) / (calm ? 0.01 : TAKE)));
      if (led) tip.set(EVEN * Math.cos(ANGLE + led.angle), TIP.y, EVEN * Math.sin(ANGLE + led.angle)); else beat(dt);
      // Der Griff folgt ein wenig, wie in einer Hand.
      grip.set(GRIP.x + (tip.x - TIP.x) * 0.2, GRIP.y, GRIP.z + (tip.z - TIP.z) * 0.2);
      if (led?.out) { dir.copy(grip).sub(tip).normalize().multiplyScalar(OUT * led.out); tip.add(dir); grip.add(dir); }
      const h = smootherstep(held, 0, 1);
      for (const c of ["x", "y", "z"] as const) { tip[c] = lerp(low[c], tip[c], h); grip[c] = lerp(high[c], grip[c], h); }
      turn.setFromUnitVectors(own, dir.copy(grip).sub(tip).normalize());
      mesh.quaternion.copy(turn);
      mesh.position.copy(tip).sub(dir.copy(low).applyQuaternion(turn));
    },
    dispose() { mesh.removeFromParent(); },
  };
}
