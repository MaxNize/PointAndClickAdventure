// Der Himmel hinter dem großen Fenster: eine Bahn von der Glut am Horizont über Violett bis in die Nacht mit Sternen, je Farbwelt
// gemalt. Sie ist höher als das Bild. Sinkt sie (`pivot:himmel`), geht die Sonne unter, und die Nacht kommt von oben nach, ohne zweites Bild.
import type { BufferGeometry } from "three";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import * as far from "../aussicht-korridor/brush.ts";
import { skyTone as farTone } from "../aussicht-korridor/sky.ts";
import { bend, clamp, heightAt, HORIZON, mix, Painting, rgb, scaleAt, seen, SKY, SUN, SUNK_AT, type Tone, type World } from "./painting.ts";

/** So weit liegt die Bahn in der Dämmerung unter ihrer Ruhelage. Zu Beginn der Prüfung steht sie darüber (`…-sinkt…` in licht.json). */
export const SETTING = 6.6;
/** Höhe der Bahn in jedem Bild der Landschaft: So tief ist der Himmel gesunken, wenn es zu sehen ist (`licht.json`). */
export const SUNK: readonly number[] = [4.8, 2.9, 2.05, 1.2, 0.75, 0.3, -2, -4.3, -SETTING];
const BASE = heightAt(HORIZON, SKY), SUN_AT = [SUN[0] * scaleAt(SKY), heightAt(SUN[1], SKY)] as const, STAR = [9, 20] as const;
/** Unten der Taghimmel des Korridors, oben sein Nachthimmel. Dazwischen gehen sie ineinander über, der Horizont der Nacht liegt bei `SETTING`. */
const HOURS: Record<World, readonly [day: far.Hour, night: far.Hour]> = { nigredo: ["glut", "abend"], albedo: ["silber", "silbernacht"] };
const [FAR_SUN, FAR_BASE] = [[far.SUN[0] * far.scaleAt(far.SKY), far.heightAt(far.SUN[1], far.SKY)], far.heightAt(far.HORIZON, far.SKY)] as const;

const [LOW, BANK, DEEP] = [0x6a1a2e, 0x2a0e2a, 0x170f36].map(rgb);

/** `s` und `y` auf der Bahn in Ruhelage. Die Sonne steht hier wie dort an ihrem Platz im selben Himmel. */
export function skyTone(kit: Kit, world: World, s: number, y: number): Tone {
  const h = y - BASE, night = clamp((h - 3.4) / 3.6), [early, late] = HOURS[world], x = s - SUN_AT[0] + FAR_SUN[0];
  const day = (): Tone => (world === "nigredo" ? glut(kit, s, y, farTone(kit, early, x, y - SUN_AT[1] + FAR_SUN[1])) : farTone(kit, early, x, y - SUN_AT[1] + FAR_SUN[1]));
  if (night === 0) return day();
  // Der Nachthorizont des Korridors ist hell. Am Tag steht er hoch im Fenster, dort soll es schwarzviolett sein.
  const own = farTone(kit, late, x, h - SETTING + FAR_BASE), dark = world === "nigredo" ? mix(own, DEEP, 0.62 * clamp((13 - h) / 7)) : own;
  return night === 1 ? dark : mix(day(), dark, night * night * (3 - 2 * night));
}
/** Unter der Sonne reicht der Dunst bis an die Stadt: Er wird nach unten karminrot, dunkle Bänke ziehen quer hindurch. */
function glut(kit: Kit, s: number, y: number, tone: Tone): Tone {
  const under = SUN_AT[1] - y, away = Math.hypot((s - SUN_AT[0]) * 0.5, under), bank = clamp((kit.noise(s * 0.09 + 21, y * 0.62, 3) * 0.75 + kit.noise(s * 0.4, y * 1.7, 5) * 0.25 - 0.47) * 6);
  return mix(mix(tone, LOW, clamp(under / 5.4) * 0.8), BANK, bank * clamp(under / 1.2) * clamp(away / 4) * 0.75);
}

const steps = (from: number, to: number, by: (at: number) => number): number[] => { const out = [from]; while (out.at(-1)! < to) out.push(out.at(-1)! + by(out.at(-1)!)); return out; };

export function sky(kit: Kit, world: World): BufferGeometry {
  const p = new Painting(), r = -SKY, xs = steps(-60, 60, (s) => (s > -21 && s < 20 ? 0.6 : 2.5)), ys = steps(-14, 38, (y) => (y < -8 ? 2 : y < 14 ? 0.3 : 1.2));
  const tone = xs.map((s) => ys.map((y) => skyTone(kit, world, s, y)));
  for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < ys.length - 1; j++) {
    const corners = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]] as const, spots = corners.map(([a, b]): V3 => bend(xs[a], ys[b], r));
    p.poly(spots, (q) => { const [a, b] = corners[spots.indexOf(q)]; return tone[a][b]; });
  }
  stars(kit, p, world);
  return p.done();
}

/** Je höher, desto heller. Zu Beginn der Prüfung ist über dem Fenster gerade der erste zu ahnen. */
function stars(kit: Kit, p: Painting, world: World): void {
  const random = kit.rng("sterne-saal"), r = -SKY - 0.25;
  for (let i = 0; i < 420; i++) {
    const s = -55 + random() * 110, h = STAR[0] + random() * 30, y = BASE + h, size = 0.03 + random() ** 4 * 0.09, own = mix(rgb(0xfff0d0), rgb(0x8a8ac0), random());
    p.poly([bend(s - size, y, r), bend(s, y - size, r), bend(s + size, y, r), bend(s, y + size, r)], mix(skyTone(kit, world, s, y), own, clamp((h - STAR[0]) / (STAR[1] - STAR[0])) * 0.85));
  }
}

/** Die Scheibe ist gemalt, nicht leuchtend: So bleibt die Sonne im Prolog tiefrot. In Kapitel 1 steht sie blass im Dunst. `size` im Fenster */
const DISC: Record<World, { size: number; low: number; high: number; bank?: readonly [top: number, under: number] }> = {
  nigredo: { size: 0.105, low: 0xf0341c, high: 0xff9a48, bank: [0x1c0b18, 0x8c2a20] },
  albedo: { size: 0.08, low: 0xf6f9fc, high: 0xffffff },
};
/** Schmale Wolkenbänke quer vor der Sonne, ab ihrer Mitte. Zu den Enden hin lösen sie sich im Himmel auf, unten glühen sie. */
const BANKS: readonly (readonly [x: number, y: number, wide: number, high: number])[] = [[0.06, 0.045, 0.66, 0.032], [-0.14, -0.022, 0.52, 0.022], [0.2, 0.094, 0.36, 0.012], [0.1, -0.066, 0.32, 0.011]];
const PARTS = 28;

/** Die Sonne um ihre Mitte. Sie sinkt mit der Bahn (`pivot:sonne`), deshalb passen die Enden der Wolken immer zum Himmel dahinter. */
export function sun(kit: Kit, world: World): BufferGeometry {
  const p = new Painting(), { size, low, high, bank } = DISC[world], n = 48, mid = seen(...SUN, SUNK_AT), [y0, y1] = [SUN[1] - size, SUN[1] + size].map((y) => heightAt(y, SUNK_AT));
  p.poly(Array.from({ length: n }, (_, i): V3 => { const a = (i / n) * Math.PI * 2; return seen(SUN[0] + Math.cos(a) * size, SUN[1] + Math.sin(a) * size, SUNK_AT); }), (q) => mix(rgb(low), rgb(high), (q[1] - y0) / (y1 - y0)));
  if (bank) for (const [k, [dx, dy, wide, tall]] of BANKS.entries()) for (const [up, tone] of [[1, rgb(bank[0])], [-1, rgb(bank[1])]] as const) {
    const spot = (i: number, out: number): readonly [V2, number] => { const t = (i / PARTS) * 2 - 1, lump = 0.45 + 1.1 * kit.noise(t * 3.4 + k * 7, up, 9); return [[SUN[0] + dx + t * wide, SUN[1] + dy + kit.noise(t * 1.6, k, 5) * 0.012 + out * up * tall * (1 - t * t) * lump * (up > 0 ? 1 : 0.5)], t]; };
    for (let i = 0; i < PARTS; i++) {
      const four = [spot(i, 0), spot(i + 1, 0), spot(i + 1, 1), spot(i, 1)], order = up > 0 ? four : four.reverse(), spots = order.map(([at]) => seen(...at, SUNK_AT + 0.3));
      p.poly(spots, (q) => { const [at, t] = order[spots.indexOf(q)]; return mix(tone, skyTone(kit, world, at[0] * scaleAt(SKY), heightAt(at[1], SKY)), Math.abs(t) ** 2.2); });
    }
  }
  return p.done().translate(-mid[0], -mid[1], -mid[2]);
}
