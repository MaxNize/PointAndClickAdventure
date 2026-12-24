// Das Siegel als Baufunktion: Wachsscheibe mit 16 Bögen, goldenes Medaillon, facettierter Kupferstern, Rückseite mit
// Gegenprägung, dazu zwei Bandenden. Gegenstand, Siegeltafel der Rotunde und Schacht benutzen dieselbe Form.
// Alle Verhältnisse stammen aus demo/items/siegel/icon.svg (Radius der Bogenscheitel = 43 Einheiten).
import type { BufferGeometry, Group } from "three";
import { finish, type Soup } from "../kit/solid.ts";
import type { Kit, V2, V3 } from "../kit/index.ts";
import { facetStar, starOutline } from "../siegelpresse/parts.ts";

/** Maße als Anteil des Radius. `front` und `back` sind die äußersten Punkte entlang Z, `mount` ist die ebene Rückwand. */
export const SEAL = { lobes: 16, valley: 38.6 / 43, medallion: 22 / 43, star: 17 / 43, front: 0.178, back: -0.108, mount: -0.09, ribbon: 62.6 / 43 } as const;
/** Radius des Gegenstands in Metern. */
export const SEAL_RADIUS = 0.12;

const RAD = Math.PI / 180, UNIT = 1 / 43;
/** Ein Bogen des Randes: Kreisbogen zwischen zwei Tälern, wie im SVG. */
const ARC = (() => {
  const half = 11.25 * RAD, chord = SEAL.valley * Math.sin(half), r = 8.1 * UNIT, center = SEAL.valley * Math.cos(half) - Math.sqrt(r * r - chord * chord);
  return { r, center, open: Math.asin(chord / r) };
})();

/**
 * Wellenrand mit 16 Bögen, Radius = Bogenscheitel, ein Bogen genau oben. Punkte gegen den Uhrzeigersinn, `per` je Bogen.
 * `grow` in Metern macht ihn ringsum größer: So schneidet man eine Mulde mit Luft.
 */
export function sealOutline(radius = SEAL_RADIUS, { per = 5, grow = 0 } = {}): V2[] {
  return Array.from({ length: SEAL.lobes * per }, (_, i): V2 => {
    const lobe = Math.floor(i / per), a = 90 * RAD + (lobe / SEAL.lobes) * 2 * Math.PI, w = ((i % per) / per) * 2 * ARC.open - ARC.open;
    const x = (ARC.center + ARC.r * Math.cos(w)) * radius + grow * Math.cos(w), y = ARC.r * Math.sin(w) * radius + grow * Math.sin(w);
    return [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
  });
}

export type SealOptions = {
  /** Radius der Bogenscheitel in Metern. */ radius?: number;
  /** Anderer Text, andere kleine Unebenheiten im Wachs. Vier Siegel nebeneinander sollen nicht gleich aussehen. */ seed?: string;
  /** Zwei Bandenden hinter der Scheibe (Gegenstand in der Hand und Siegeltafel, nicht im Schacht). */ ribbons?: boolean;
  /** Rückseite mit Gegenprägung und Schrift. `false`, wenn sie nie zu sehen ist: spart rund 1.600 Dreiecke. */ back?: boolean;
  /** Weniger Punkte im Rund, gleiche Form: für Siegel, die man nur aus ein paar Metern sieht. Mit `back: false` rund 2.000 statt 3.450 Dreiecke. */ far?: boolean;
};

/** Strahlenkranz: Keile, die abwechselnd nach links und rechts kippen. Einer davon fängt immer Licht. */
function rays(count: number, outer: number, inner: number, z: number, height: number): BufferGeometry {
  const soup: Soup = { points: [], index: [] }, n = count * 2;
  for (let i = 0; i < n; i++) for (const r of [outer, inner]) { const a = (i / n) * 2 * Math.PI + Math.PI / 2; soup.points.push(Math.cos(a) * r, Math.sin(a) * r, z + (i % 2 ? height : 0) * (r / outer)); }
  soup.points.push(0, 0, z, 0, 0, z - 0.03);
  for (let i = 0; i < n; i++) { const a = i * 2, b = ((i + 1) % n) * 2; soup.index.push(a, b, b + 1, a, b + 1, a + 1, a + 1, b + 1, n * 2, b, a, n * 2 + 1); }
  return finish(soup, { crease: 5 });
}

/** Wachsrand: Ringe vom Medaillon zum Wellenrand und auf die Rückseite. Jeder Bogen ist ein eigenes Kissen. */
function wax(kit: Kit, seed: number, far: boolean): BufferGeometry {
  const rim = sealOutline(1, { per: far ? 4 : 5 }), n = rim.length, per = n / SEAL.lobes, inner = 0.7;
  // [Anteil des Wegs von `inner` zum Rand, Höhe am Bogen, Höhe im Tal]
  const rows: [number, number, number][] = [[-0.12, 0.05, 0.05], [0, 0.098, 0.098], [0.22, 0.118, 0.11], [0.52, 0.136, 0.108], [0.78, 0.119, 0.082], [0.93, 0.082, 0.046], [1, 0.012, 0], [0.9, -0.072, -0.058], [0.64, -0.09, -0.09], [0, -0.09, -0.09]];
  // Von fern fehlen die Reihen, die unter dem Wulst und hinter der Scheibe liegen
  if (far) { rows.splice(8, 1); rows.shift(); }
  const soup: Soup = { points: [], index: [] };
  for (const [t, top, valley] of rows) for (let i = 0; i < n; i++) {
    const [ox, oy] = rim[i], a = Math.atan2(oy, ox), crest = Math.sin((((i % per) / per)) * Math.PI), edge = Math.max(0, t);
    const slump = (kit.noise(ox * 2.2, oy * 2.2, seed) - 0.5) * 0.045 * edge, x = Math.cos(a) * inner * (1 - t) + ox * t, y = Math.sin(a) * inner * (1 - t) + oy * t;
    const bump = t > 0 && top > 0 ? (kit.noise(x * 5, y * 5, seed + 9) - 0.5) * 0.02 : 0;
    soup.points.push(x * (1 + slump), y * (1 + slump), valley + (top - valley) * crest + bump);
  }
  // Innen geschlossen: Die Verdeckung hält sonst alles dahinter für vergraben
  for (let k = 0; k < rows.length; k++) for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, next = ((k + 1) % rows.length) * n, a = k * n + i, b = k * n + j, c = next + j, d = next + i;
    soup.index.push(a, d, c, a, c, b);
  }
  const g = finish(soup, { crease: 70 });
  // Fingerfett und Schmutz sitzen in den Tälern, die Bogenrücken sind blank gerieben
  kit.paint(g, { dirt: 0.4, where: ([x, y, z]) => { const r = Math.hypot(x, y); return r > 0.86 && r < 0.93 ? 1 : z < 0 ? 0.45 : 0; } });
  kit.paint(g, { wear: 0.5, tone: 0.3, where: ([x, y, z]) => (z > 0.1 && Math.hypot(x, y) > 0.78 ? 1 : 0) });
  g.userData.painted = true;
  return g;
}

/** Zeichen einzeln auf einen Kreis gesetzt, unten herum lesbar. */
function arcText(kit: Kit, text: string, radius: number, height: number, z: number): BufferGeometry {
  const step = (height * 1.02) / radius / RAD;
  return kit.merge([...text].map((c, i) => {
    const a = -90 + (i - (text.length - 1) / 2) * step;
    return kit.place(kit.text7(c, { height, depth: 0.026, weight: 0.17, bevel: 0 }), { at: [Math.cos(a * RAD) * (radius + height / 2), Math.sin(a * RAD) * (radius + height / 2), z], rotate: [0, 0, a + 90] });
  }));
}

function ribbon(kit: Kit, side: -1 | 1): BufferGeometry {
  // Mittellinie und Breite aus dem Icon: oben unter der Scheibe, schräg nach außen, unten die Kerbe
  const steps = 7, soup: Soup = { points: [], index: [] }, thick = 0.012, columns: V3[][] = [];
  const top: V2[] = [[4.5, -22], [18.5, -20]], bottom: V2[] = [[13.5, -62.6], [26.5, -57.4]], notch: V2 = [17.6, -54];
  for (let k = 0; k <= steps; k++) {
    const t = k / steps, wave = Math.sin(t * 5.2 + (side > 0 ? 0.7 : 0)) * 0.02 * t - 0.035 - 0.018 * t;
    const at = (u: number): V3 => {
      const l = [top[0][0] + (bottom[0][0] - top[0][0]) * t, top[0][1] + (bottom[0][1] - top[0][1]) * t], r = [top[1][0] + (bottom[1][0] - top[1][0]) * t, top[1][1] + (bottom[1][1] - top[1][1]) * t];
      const mid = u === 0.5 && k === steps, x = mid ? notch[0] : l[0] + (r[0] - l[0]) * u, y = mid ? notch[1] : l[1] + (r[1] - l[1]) * u;
      return [side * x * UNIT, y * UNIT, wave + Math.sin(u * Math.PI) * 0.014];
    };
    columns.push([at(0), at(0.5), at(1)]);
  }
  const m = 3, rows = columns.length;
  for (const lift of [0, -thick]) for (const c of columns) for (const [x, y, z] of c) soup.points.push(x, y, z + lift);
  const quad = (a: number, b: number, c: number, d: number, flip: boolean) => soup.index.push(...(flip !== (side < 0) ? [a, c, b, a, d, c] : [a, b, c, a, c, d]));
  for (let k = 0; k < rows - 1; k++) for (let u = 0; u < m - 1; u++) { const a = k * m + u, q = rows * m; quad(a, a + m, a + m + 1, a + 1, false); quad(q + a, q + a + m, q + a + m + 1, q + a + 1, true); }
  const edge: number[] = [...columns.keys()].map((k) => k * m).concat([1, 2].map((u) => (rows - 1) * m + u), [...columns.keys()].reverse().slice(1).map((k) => k * m + m - 1), [1]);
  for (let i = 0; i < edge.length; i++) { const a = edge[i], b = edge[(i + 1) % edge.length], q = rows * m; quad(a, q + a, q + b, b, false); }
  const g = kit.uv(finish(soup, { crease: 40 }), "grain", { along: "y" });
  // rechts dunkler als links, zu den Enden hin heller, die Kanten abgegriffen
  kit.paint(g, { tone: side > 0 ? 0.55 : 1 });
  return kit.paint(g, { wear: 0.35, where: ([, y]) => (y < -1.2 ? 0.8 : 0) });
}

/**
 * Ein Siegel. Mitte der Scheibe im Ursprung, Vorderseite nach +Z, eine Sternspitze nach +Y. Rückwand eben bei
 * `SEAL.mount × radius`, dort liegt es auf. Gibt eine namenlose Gruppe zurück: Wer es bewegt, hängt sie an seinen Knoten.
 */
export function seal(kit: Kit, { radius = SEAL_RADIUS, seed = "a", ribbons = true, back = true, far = false }: SealOptions = {}): Group {
  const s = (g: BufferGeometry) => { const painted = g.userData.painted; const out = kit.place(g, { scale: radius }); if (painted) out.userData.painted = true; return out; };
  const round = (profile: V2[], segments = far ? 24 : 40) => kit.place(kit.lathe(profile, { segments, bevel: 0, crease: 38 }), { rotate: [90, 0, 0] });
  const number = Math.floor(kit.rng(`siegel/${seed}`)() * 90), m = SEAL.medallion;
  // Wulst um das Medaillon, innen die dunkle Rinne
  const bead = round([[m - 0.02, 0.084], [0.55, 0.086], [0.586, 0.132], [0.617, 0.144], [0.648, 0.131], [0.67, 0.096], [0.71, 0.094], [0.6, 0.06]]);
  kit.paint(bead, { dirt: 1, where: ([x, y, z]) => (z < 0.1 && Math.hypot(x, y) < 0.56 ? 1 : 0) });
  kit.paint(bead, { dirt: 0.5, where: ([x, y]) => (Math.abs(Math.hypot(x, y) - 0.678) < 0.012 ? 1 : 0) });
  kit.paint(bead, { tone: 0.35, wear: 0.5, where: ([,, z]) => (z > 0.13 ? 1 : 0) });
  bead.userData.painted = true;
  const medal = round([[0.42, 0.1], [m, 0.08], [m, 0.122], [m - 0.012, 0.136], [m - 0.034, 0.136], [m - 0.046, 0.124], [0.446, 0.122]]), field = rays(far ? 16 : 24, 0.448, 0.12, 0.11, far ? 0.005 : 0.011);
  kit.paint(medal, { wear: 0.35, where: ([,, z]) => (z > 0.13 ? 1 : 0) });
  kit.paint(medal, { dirt: 0.7, where: ([x, y, z]) => (z > 0.1 && Math.abs(Math.hypot(x, y) - (m - 0.046)) < 0.01 ? 1 : 0) });
  medal.userData.painted = true; field.userData.painted = true;
  // Der Stern sitzt auf einer Stufe: sie zeichnet die Kontur, die im SVG eine Linie ist
  const step = kit.extrude(starOutline(SEAL.star + 0.022, 0.43), { depth: 0.024, bevel: 0.006, segments: 1, rim: 0 }), star = facetStar(SEAL.star, SEAL.front - 0.132, 0.01, 0.006);
  star.userData.painted = true; step.userData.painted = true;
  kit.paint(star, { wear: 0.75, where: ([x, y, z]) => (z > 0.03 && Math.hypot(x, y) < 0.02 ? 1 : 0.15) });
  const front = kit.group(
    kit.mesh(s(wax(kit, number, far)), "wachs"), kit.mesh(s(bead), "wachs"), kit.mesh(s(medal), "gold"), kit.mesh(s(kit.paint(field, { wear: 0.12 })), "gold"),
    kit.mesh(s(kit.place(kit.paint(step, { dirt: 0.85, tone: -0.6 }), { at: [0, 0, 0.104] })), "kupfer"), kit.mesh(s(kit.place(star, { at: [0, 0, 0.132] })), "kupfer"),
  );
  if (back) front.add(...reverse(kit, round, s));
  else if (!far) front.add(kit.mesh(s(kit.paint(round([[0, -0.09], [0.71, -0.09], [0.71, -0.05], [0, -0.05]], 24), {})), "wachs"));
  if (ribbons) front.add(...([-1, 1] as const).map((side) => kit.mesh(s(ribbon(kit, side)), "samt")));
  return front;
}

/** Rückseite: Der Stempel hat das Blech durchgedrückt, der Stern steht vertieft. Darum die Spur der Presse und der Name. */
function reverse(kit: Kit, round: (p: V2[], segments?: number) => BufferGeometry, s: (g: BufferGeometry) => BufferGeometry) {
  const m = SEAL.medallion - 0.05, turn = (g: BufferGeometry) => kit.place(g, { rotate: [0, 180, 0] });
  const plate = kit.csg.cut(round([[0, 0.05], [m, 0.05], [m, 0.102], [m - 0.03, 0.102], [m - 0.04, 0.094], [0, 0.094]], 30), [kit.place(facetStar(SEAL.star - 0.01, 0.04, 0.02, 0.004), { at: [0, 0, 0.0955], rotate: [180, 0, 180] })], { crease: 20 });
  plate.userData.painted = true;
  kit.paint(plate, { dirt: 0.55, where: ([x, y, z]) => (z < 0.0935 && Math.hypot(x, y) < SEAL.star ? 1 : 0.1) });
  const bed = round([[0.42, 0.082], [0.505, 0.082], [0.522, 0.103], [0.552, 0.103], [0.568, 0.094], [0.712, 0.0935], [0.6, 0.06]], 32);
  bed.userData.painted = true;
  kit.paint(bed, { dirt: 0.8, where: ([x, y, z]) => (z < 0.09 && Math.hypot(x, y) < 0.52 ? 1 : 0) });
  const letters = kit.paint(arcText(kit, "KABINETT", 0.655, 0.115, 0.082), { tone: 0.3, wear: 0.4 });
  letters.userData.painted = true;
  return [kit.mesh(s(turn(plate)), "messing"), kit.mesh(s(turn(bed)), "wachs"), kit.mesh(s(turn(letters)), "wachs")];
}
