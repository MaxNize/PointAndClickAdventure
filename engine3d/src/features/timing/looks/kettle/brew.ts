// Antwort des Suds auf einen Treffer (FA-E-63): Die Blase zerfällt in Ringe, der Sud leuchtet kurz auf und die Schlieren ziehen nach.
import { Mesh, TorusGeometry } from "three/webgpu";
import { LEVEL } from "./level.ts";
import { createSurface, dress } from "./surface.ts";

const RINGS = 3, SEC = 0.75, GLOW = 0.42, MORE = 0.4, QUIET = 0.14, FADE = 0.22;
type Ring = { mesh: Mesh; age: number; size: number };

/** `blue` und `pale`: Haut und Schlieren des Assets. In der nahen Ansicht (`near`) ersetzt sie eine feinere. */
export function createBrew(blue: Mesh, pale: Mesh) {
  const surface = createSurface(blue, pale), flat = dress(new TorusGeometry(1, 0.07, 6, 48).rotateX(Math.PI / 2), pale.geometry), pool = Array.from({ length: RINGS * 3 }, (): Ring => {
    const mesh = new Mesh(flat, pale.material);
    mesh.visible = false; mesh.userData.glow = 0.5; mesh.castShadow = false;
    return { mesh, age: Infinity, size: 0 };
  });
  let next = 0, light = 0, fade = FADE, quiet = 0, calmed = 0, spin = 0, angle = 0, drag = 0;
  return {
    meshes: [...surface.meshes, ...pool.map((r) => r.mesh)],
    /** Ringe an einem Ort, `after` s später: Wer etwas zu früh rührt, sieht sie trotzdem erst, wenn die Blase platzt. */
    burst(x: number, z: number, after: number) {
      for (let i = 0; i < RINGS; i++) { const r = pool[next++ % pool.length]!; r.age = -after - i * 0.09; r.size = 0.05 + 0.028 * i; r.mesh.position.set(x, LEVEL, z); }
      light = 1;
    },
    stir() { spin += 1.9; },
    /** Der Sud leuchtet auf, nach `sec` ist es fast vorbei. */
    shine(sec = FADE / 0.44) { light = 1; fade = sec * 0.44; },
    /** Keine Ringe mehr */
    clear() { for (const r of pool) { r.age = Infinity; r.mesh.visible = false; } },
    /** Liegt der Sud ruhig da (1), leuchtet er still (FA-E-66). */
    still(on: number) { quiet = on; },
    /** Der Löffel zieht den Sud ständig mit (rad/s), 0 lässt ihn auslaufen. */
    drag(speed: number) { drag = speed * 0.4; },
    update(dt: number, calm: boolean, near: boolean) {
      surface.show(near);
      for (const r of pool) {
        r.age += dt;
        const x = r.age / SEC, on = x >= 0 && x < 1;
        r.mesh.visible = on;
        if (!on) continue;
        // Weitet sich und sinkt dabei weg, so braucht er keine Durchsicht.
        const s = r.size * (0.55 + 0.9 * (1 - (1 - x) ** 2));
        r.mesh.scale.set(s, r.size * (1 - 0.6 * x), s);
        r.mesh.position.y = LEVEL + 0.013 - 0.02 * x * x;
      }
      light *= 0.5 ** (dt / fade); if (light < 0.05) fade = FADE;
      calmed += (quiet - calmed) * (1 - 0.5 ** (dt / 0.25)); spin = drag + (spin - drag) * 0.5 ** (dt / (drag ? 0.25 : 0.6)); angle += spin * dt * (calm ? 0.5 : 1);
      if (near) surface.update(GLOW + MORE * light + QUIET * calmed, -angle);
    },
    dispose() { surface.dispose(); flat.dispose(); for (const r of pool) r.mesh.removeFromParent(); },
  };
}
