// Handwerkzeug, das an der Wand hängt, als Umriss auf dem Schattenbrett klebt und auf der Werkbank liegt. Jedes Werkzeug
// steht in der XY-Ebene, Griff nach unten, Mitte der Dicke bei z = 0. Ursprung ist der Punkt, an dem der Haken es hält.
import type { BufferGeometry } from "three";
import type { MaterialName } from "../../src/materials/names.ts";
import type { Kit, V2, V3 } from "../kit/index.ts";
import { cast } from "../siegelpresse/parts.ts";

/** Teile je Material, damit das Asset alles Gleiche zusammenfassen und das Schattenbrett den Umriss rechnen kann. */
export type Tool = [BufferGeometry, MaterialName][];
const RAD = Math.PI / 180;

/** Holzgriff mit Bauch, oval, abgegriffen in der Mitte. Läuft von `top` nach `bottom` entlang Y. */
export function handle(kit: Kit, [top, bottom]: V2, r: number, { flat = 0.72, belly = 0.18, radial = 9, tone = 0.35 } = {}): BufferGeometry {
  const n = 7, l = top - bottom, path = Array.from({ length: n + 1 }, (_, i): V3 => [0, top - (i / n) * l, 0]);
  const g = kit.tube(path, 0, { profile: kit.circle(1, radial).map(([x, y]): V2 => [x * r, y * r * flat]), normal: [0, 0, 1], taper: (t) => (t > 0.98 ? 0.8 : 0.86 + belly * Math.sin(Math.min(1, t * 1.15) * Math.PI) ** 2 + 0.16 * t ** 6) });
  kit.paint(g, { tone });
  kit.paint(g, { wear: 0.75, where: ([, y]) => { const t = (top - y) / l; return t > 0.42 && t < 0.92 ? 0.6 : 0.1; } });
  g.userData.painted = true;
  return g;
}

/** Flaches Eisen aus einem Umriss: Kanten blank, dazu Stellen, an denen es arbeitet. */
const flat = (kit: Kit, outline: V2[] | { outline: V2[]; holes: V2[][] }, thick: number, rubbed?: (p: V3, n: V3) => number, bevel = Math.min(0.0034, thick * 0.3)) =>
  cast(kit, kit.extrude(outline, { depth: thick, bevel, segments: 1, rim: 0, center: true }), { wear: 0.95, rubbed });

/** Schlosserhammer: links die Bahn, rechts die Finne. Der Haken greift unter den Kopf. */
export function hammer(kit: Kit, { length = 0.5, head = 0.15, thick = 0.036, radial = 9 } = {}): Tool {
  const h = head / 2, t = thick / 2;
  const side: V2[] = [[-h, -t], [-h * 0.72, -t], [-h * 0.6, -t * 0.72], [-h * 0.3, -t], [h * 0.34, -t], [h * 0.5, -t * 0.8], [h, -t * 0.16], [h, t * 0.16], [h * 0.5, t * 0.8], [h * 0.34, t], [-h * 0.3, t], [-h * 0.6, t * 0.72], [-h * 0.72, t], [-h, t]];
  return [
    [flat(kit, side, thick * 0.92, ([x]) => (x < -h * 0.94 || x > h * 0.8 ? 1 : 0)), "gusseisen"],
    [handle(kit, [t + 0.004, -length + t], thick * 0.42, { radial }), "holz"],
  ];
}

/** Maul eines Gabelschlüssels um den Ursprung, offen nach oben, um `tilt` gekippt. Beginnt rechts am Hals, endet links. */
function fork(r: number, slot: number, neck: number, tilt: number): V2[] {
  const at = (deg: number, q = r): V2 => [Math.cos(deg * RAD) * q, Math.sin(deg * RAD) * q], jaw = Math.asin(slot / 2 / r) / RAD, spin = ([x, y]: V2): V2 => { const c = Math.cos(tilt * RAD), s = Math.sin(tilt * RAD); return [x * c - y * s, x * s + y * c]; };
  const arc = (a: number, b: number) => Array.from({ length: 6 }, (_, i) => at(a + ((b - a) * i) / 5)), low = -90 + (Math.asin(neck / r) / RAD) * 1.5;
  return [[neck, -r * 1.12] as V2, ...[...arc(low, 90 - jaw), [slot / 2, -r * 0.1] as V2, [slot * 0.28, -r * 0.34] as V2, [-slot * 0.28, -r * 0.34] as V2, [-slot / 2, -r * 0.1] as V2, ...arc(90 + jaw, 270 - (low + 90))].map(spin), [-neck, -r * 1.12] as V2];
}

/** Doppelgabelschlüssel, hängt mit dem oberen Maul am Haken. `length` von Mitte zu Mitte. */
export function wrench(kit: Kit, { length = 0.44, r = 0.05, slot = 0.042, thick = 0.014 } = {}): Tool {
  const upper = fork(r, slot, r * 0.32, -14), lower = fork(r * 1.12, slot * 1.2, r * 0.36, -14).map(([x, y]): V2 => [-x, -y - length]);
  return [[flat(kit, [...upper, ...lower], thick, (p, n) => (Math.abs(n[2]) < 0.3 && (p[1] > -r * 0.4 || p[1] < -length + r * 0.4) ? 0.7 : 0)), "nietenstahl"]];
}

/** Schmiedezange: zwei gleiche Schenkel über Kreuz, hängt mit offenen Griffen. Gelenk im Ursprung. */
export function tongs(kit: Kit, { up = 0.13, down = 0.36, spread = 0.075 } = {}): Tool {
  const leg: V2[] = [[-0.03, up], [-0.007, up], [-0.007, up * 0.72], [-0.016, up * 0.42], [0.021, 0.024], [0.026, -0.012], [spread * 0.72, -down * 0.45], [spread + 0.009, -down], [spread - 0.007, -down - 0.004], [spread * 0.42, -down * 0.45], [-0.006, -0.03], [-0.026, -0.012], [-0.044, up * 0.42], [-0.038, up * 0.72]];
  const one = flat(kit, kit.roundCorners(leg, 0.006, { segments: 1 }), 0.011, ([, y]) => (y > up * 0.9 || y < -down * 0.6 ? 0.55 : 0));
  return [[kit.merge(kit.place(one, { at: [0, 0, 0.0058] }), kit.place(one, { at: [0, 0, -0.0058], rotate: [0, 180, 0] })), "nietenstahl"], [kit.rivets([[0, 0, 0.011]], { radius: 0.014, segments: 10, height: 0.006 }), "messing"]];
}

/** Fuchsschwanz: hängt am Griff, das Blatt zeigt nach unten, die Zähne nach links. */
export function saw(kit: Kit, { length = 0.5, wide = 0.12, tip = 0.055 } = {}): Tool {
  const teeth = 38, left = (t: number) => -wide / 2 + 0.004 * t, edge = Array.from({ length: teeth }, (_, i): V2[] => { const t = i / teeth, y = -0.075 - t * length; return [[left(t), y], [left(t) - 0.0062, y - (length / teeth) * 0.82]]; }).flat();
  const blade = kit.extrude([...edge, [left(1), -0.075 - length], [left(1) + tip - 0.012, -0.075 - length], [left(1) + tip, -0.063 - length], [wide / 2, -0.12], [wide / 2 - 0.012, -0.075]], { depth: 0.0022, bevel: 0, center: true });
  kit.paint(blade, { wear: 0.42, dirt: 0.25 });
  kit.paint(blade, { wear: 1, where: ([x, y]) => (x < left((-0.075 - y) / length) + 0.002 ? 1 : 0) });
  blade.userData.painted = true;
  // Griff mit Grifföffnung, Horn oben links
  const outer = kit.curve([[-0.068, -0.108], [-0.06, -0.05], [-0.078, 0.006], [-0.05, 0.03], [-0.012, 0.018], [0.03, 0.026], [0.062, 0.012], [0.06, -0.05], [0.066, -0.108], [0.02, -0.122], [-0.03, -0.122]], 2), hole = kit.curve([[-0.034, -0.062], [-0.036, -0.022], [0, -0.012], [0.034, -0.022], [0.034, -0.062], [0, -0.072]], 2);
  const grip = kit.extrude({ outline: outer, holes: [hole] }, { depth: 0.024, bevel: 0.005, segments: 2, rim: 0, center: true });
  return [[blade, "nietenstahl"], [cast(kit, grip, { wear: 0.8, tone: 0.3, rubbed: ([, y], n) => (y > -0.03 && Math.abs(n[2]) < 0.9 ? 0.6 : 0) }), "holz"], [kit.rivets([[-0.04, -0.094, 0.0115], [0.004, -0.1, 0.0115], [0.044, -0.094, 0.0115]], { radius: 0.0075, segments: 8, style: "round", height: 0.003 }), "messing"]];
}

/** Stechbeitel: Griff mit Zwinge, steckt in einer Leiste, die auf Höhe des Ursprungs sitzt. */
export function chisel(kit: Kit, { length = 0.3, width = 0.022, tone = 0.1 } = {}): Tool {
  const grip = kit.lathe([[0, 0.002], [0.0095, 0.002], [0.0125, 0.03], [0.0165, 0.078], [0.017, 0.11], [0.0135, 0.127], [0, 0.13]], { segments: 9, bevel: 0, crease: 60 }), w = width / 2;
  kit.uv(grip, "grain", { along: "y" }); kit.paint(grip, { tone, wear: 0.2 }); kit.paint(grip, { wear: 0.8, where: ([, y]) => (y > 0.1 ? 1 : 0) }); grip.userData.painted = true;
  const blade = flat(kit, [[-0.0042, 0.01], [-0.0042, -0.035], [-w, -0.06], [-w, -length], [w, -length], [w, -0.06], [0.0042, -0.035], [0.0042, 0.01]], 0.006, ([, y]) => (y < -length + 0.03 ? 1 : 0), 0.001);
  return [[grip, "holz"], [kit.lathe([[0, -0.012], [0.0098, -0.012], [0.0105, 0.012], [0, 0.012]], { segments: 9, bevel: 0 }), "messing"], [blade, "nietenstahl"]];
}

/** Rollgabelschlüssel: fester Backen oben, beweglicher darunter, dazwischen die Rändelschraube. */
export function adjustable(kit: Kit, { length = 0.6 } = {}): Tool {
  const body: V2[] = [[-0.034, 0.052], [0.066, 0.052], [0.07, 0.02], [0.028, 0.014], [0.02, -0.014], [0.02, -0.056], [0.03, -0.085], [0.024, -0.13], [0.021, -length + 0.03], [0.012, -length], [-0.012, -length], [-0.021, -length + 0.03], [-0.024, -0.13], [-0.034, -0.085]];
  const slide: V2[] = [[0.012, -0.03], [0.064, -0.03], [0.064, -0.052], [0.05, -0.068], [0.012, -0.068]];
  const hole = kit.circle(0.0085, 10, [0, -length + 0.026]);
  return [
    [kit.merge(flat(kit, { outline: kit.roundCorners(body, 0.007, { segments: 1 }), holes: [hole] }, 0.02, ([x, y]) => (x > 0.03 && y < 0.03 ? 0.9 : 0)), flat(kit, slide, 0.015, ([, y]) => (y > -0.034 ? 0.9 : 0))), "nietenstahl"],
    [kit.place(kit.lathe([[0, -0.013], [0.0105, -0.013], [0.0105, 0.013], [0, 0.013]], { segments: 12, bevel: 0 }), { at: [0.034, -0.08, 0] }), "messing"],
  ];
}

/** Anschlagwinkel: Holz mit Messingkante als Anschlag, Stahlzunge nach unten. */
export function square(kit: Kit, { down = 0.56, out = 0.24, wide = 0.044 } = {}): Tool {
  const marks = kit.merge(Array.from({ length: 11 }, (_, i) => kit.place(kit.bevelBox(i % 5 ? 0.009 : 0.016, 0.0016, 0.0008, { bevel: 0 }), { at: [wide - (i % 5 ? 0.0045 : 0.008), -0.05 - i * 0.045, 0.0036] })));
  const tongue = flat(kit, { outline: [[0, 0.03], [wide, 0.03], [wide, -down + wide], [0, -down + wide]], holes: [kit.circle(0.007, 10, [wide / 2, 0.012])] }, 0.006, undefined, 0.001);
  const stock = kit.place(kit.bevelBox(out, wide, 0.022, { bevel: 0.003, rim: 0 }), { at: [out / 2, -down + wide / 2, 0] });
  return [[tongue, "nietenstahl"], [marks, "tafel"], [cast(kit, stock, { wear: 0.8, tone: 0.1 }), "holz"], [kit.paint(kit.merge(kit.place(kit.bevelBox(out - 0.002, 0.005, 0.0235, { bevel: 0.001, rim: 0 }), { at: [out / 2, -down + wide - 0.001, 0] }), kit.rivets([[0.012, -down + wide * 0.5, 0.011], [wide - 0.012, -down + wide * 0.5, 0.011]], { radius: 0.005, segments: 6 })), { wear: 0.6 }), "messing"]];
}
