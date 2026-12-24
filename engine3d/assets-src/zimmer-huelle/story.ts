// Was die Wände erzählen: rechts Reginas volle Nische und ihre gerahmten Zeugnisse, links dieselben Stellen, leer.
import type { BufferGeometry, Object3D } from "three";
import { moulding } from "../kit/joinery.ts";
import type { V3 } from "../kit/solid.ts";
import { jar, put, scroll, shelve, stack } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";
import { sheet } from "../werkstatt-huelle/masonry.ts";
import { NICHE, PICTURES } from "./measures.ts";

/** Buch, stehend, Rücken nach +Z, mit zwei Bünden. Mitte der Standfläche im Ursprung. */
function book(kit: Kit, w: number, h: number, d: number, tone: number): { cover: BufferGeometry; pages: BufferGeometry } {
  const shell = kit.bevelBox(w, h, d, { bevel: 0.004, segments: 1, rim: 0 }), pages = kit.bevelBox(w - 0.008, 0.004, d - 0.012, { bevel: 0, rim: 0 });
  const bands = [0.25, 0.72].map((t) => kit.place(kit.bevelBox(w + 0.004, 0.007, 0.012, { bevel: 0.002, segments: 1, rim: 0 }), { at: [0, h * (t - 0.5), d / 2 - 0.003] }));
  return { cover: kit.place(kit.paint(kit.merge(shell, ...bands), { tone }), { at: [0, h / 2, 0] }), pages: kit.place(pages, { at: [0, h + 0.0015, 0] }) };
}

/** Reginas Nische: Bücher der Familie, Gläser, eine Rolle. Alles auf dem Nischenboden. */
export function reginasNiche(kit: Kit): Object3D[] {
  const random = kit.rng("nische-regina"), covers: BufferGeometry[] = [], pages: BufferGeometry[] = [], out: Object3D[] = [], y = NICHE.sill + 0.002;
  let x = NICHE.regina - NICHE.width / 2 + 0.02;
  for (let i = 0; i < 9; i++) {
    const w = 0.022 + random() * 0.022, h = 0.19 + random() * 0.1, lean = i === 8 ? -13 : 0, { cover, pages: paper } = book(kit, w, h, 0.14, random() * 1.6 - 0.8);
    const at: V3 = [x + w / 2 + (lean ? 0.028 : 0), y, -0.12 + random() * 0.02];
    covers.push(kit.place(cover, { at, rotate: [0, (random() - 0.5) * 5, lean] }));
    pages.push(kit.place(paper, { at, rotate: [0, 0, lean] }));
    x += w + 0.002;
  }
  out.push(kit.mesh(kit.merge(covers), "leder"), kit.mesh(kit.merge(pages), "papier"));
  const right = NICHE.regina + NICHE.width / 2, goods = stack(
    put(kit, jar(kit, { r: 0.032, h: 0.12, tag: { y: 0.05, w: 0.04, h: 0.03 } }), { at: [right - 0.055, y, -0.15] }),
    put(kit, jar(kit, { r: 0.024, h: 0.085 }), { at: [right - 0.105, y, -0.075] }),
    put(kit, scroll(kit, 0.016, 0.2, 0.3), { at: [right - 0.13, y + 0.017, -0.035], rotate: [0, 12, 0] }),
  );
  return [...out, ...shelve(kit, goods)];
}

const wood = (kit: Kit, w: number, h: number): BufferGeometry[] =>
  moulding(kit, { w: w + 0.045, d: h + 0.045 }, [[0, 0], [0, 0.012], [0.006, 0.018], [0.016, 0.014], [0.0225, 0.006]], { seed: `rahmen${w}` }).map((g) => kit.place(g, { rotate: [90, 0, 0] }));

/** Gerahmte Zeugnisse neben Reginas Nische: Blatt mit Zeilen und Siegel. Eines hängt schief. */
export function certificates(kit: Kit): Object3D[] {
  const frames: BufferGeometry[] = [], sheets: BufferGeometry[] = [], ink: BufferGeometry[] = [], seals: BufferGeometry[] = [];
  PICTURES.forEach(([dx, y, w, h], i) => {
    const pose = { at: [NICHE.regina + dx, y, 0.006] as V3, rotate: [0, 0, i ? 0 : 1.6] as V3 }, set = (g: BufferGeometry) => kit.place(g, pose);
    frames.push(...wood(kit, w, h).map(set));
    sheets.push(set(kit.paint(kit.place(kit.bevelBox(w, h, 0.004, { bevel: 0, rim: 0 }), { at: [0, 0, 0.001] }), { tone: 0.4 })));
    for (let k = 0; k < 6; k++) ink.push(set(kit.place(kit.bevelBox(w * (k ? 0.62 - (k % 3) * 0.07 : 0.4), k ? 0.0035 : 0.011, 0.001, { bevel: 0, rim: 0 }), { at: [0, h * (0.33 - k * 0.095), 0.0038] })));
    seals.push(set(kit.place(kit.lathe([[0, 0], [0.017, 0], [0.019, 0.003], [0.012, 0.005], [0, 0.005]], { segments: 14 }), { at: [w * 0.24, -h * 0.34, 0.003], rotate: [90, 0, 0] })));
  });
  return [kit.mesh(kit.paint(kit.merge(frames), { dirt: 0.6, tone: -0.6 }), "gold"), kit.mesh(kit.merge(sheets), "papier"), kit.mesh(kit.merge(ink), "tafel", { castShadow: false }), kit.mesh(kit.merge(seals), "wachs", { castShadow: false })];
}

/** Auf Vitas Seite blieben nur Nägel und helle Flecken, wo der Putz nie Ruß abbekam */
export const ghosts = (kit: Kit): BufferGeometry[] =>
  PICTURES.map(([dx, y, w, h]) => {
    const x = NICHE.vita + dx, a = w / 2 + 0.02, b = h / 2 + 0.02, g = sheet(kit, [[x - a, y - b], [x + a, y - b], [x + a, y + b], [x - a, y + b]], [], 0.08);
    g.userData.painted = true;
    return kit.place(kit.paint(g, { tone: 1, wear: 0.12 }), { at: [0, 0, -0.0015] });
  });
export const nailsLeft = (kit: Kit): BufferGeometry[] =>
  PICTURES.map(([dx, y, , h]) => kit.place(kit.lathe([[0, 0], [0.004, 0], [0.004, 0.018], [0, 0.02]], { segments: 7 }), { at: [NICHE.vita + dx, y + h / 2 + 0.03, 0], rotate: [78, 0, 0] }));
