// Museumsschild „Bühne der Erzählung“ an der rechten Schrägwand: dunkle Tafel mit Messingrand, oben eine lachende und eine weinende Maske.
// Gebaut mit Blick nach +z. Im Raum zeigt −X des Assets in den Saal (Drehung in `base.json`), darum am Ende eine Vierteldrehung.
import { defineAsset, type Kit } from "../kit/index.ts";
import { mask } from "../notausgang/maske.ts";
import { lettering } from "../notausgang/schrift.ts";
import { cast } from "../siegelpresse/parts.ts";

/** Bilderlampe über der Tafel: ein Rohr aus der Wand, daran ein nach unten offener Schirm mit einer Soffittenlampe. */
function pictureLamp(kit: Kit) {
  const y = Y + H / 2 + 0.12, out = 0.19, arc = Array.from({ length: 9 }, (_, i): [number, number] => { const a = (-12 + (i / 8) * 204) * (Math.PI / 180); return [Math.cos(a) * 0.034, Math.sin(a) * 0.034]; });
  const shell = [...arc, ...arc.map(([a, b]): [number, number] => [a * 0.9, b * 0.9]).reverse()];
  const shade = kit.place(kit.extrude(shell, { depth: 0.34, bevel: 0, rim: 0, center: true }), { at: [0, y, out], rotate: [0, 90, 0] });
  const arm = kit.tube([[0, y - 0.06, 0], [0, y - 0.06, 0.05], [0, y + 0.05, 0.1], [0, y + 0.036, out]], 0.0075, { bend: 0.03, bendSegments: 4, radial: 8 }), foot = kit.place(kit.lathe([[0, 0], [0.032, 0], [0.032, 0.006], [0.012, 0.014], [0, 0.014]], { segments: 16, bevel: 0.001 }), { at: [0, y - 0.06, 0], up: [0, 0, 1] });
  return [
    kit.mesh(kit.merge(cast(kit, shade, { wear: 0.4 }), arm, foot), "messing"),
    kit.mesh(kit.place(kit.lathe([[0, 0], [0.011, 0.004], [0.011, 0.276], [0, 0.28]], { segments: 10, bevel: 0 }), { at: [-0.14, y - 0.004, out], up: [1, 0, 0] }), "leuchten-gold", { castShadow: false }),
    kit.marker("light", "schildlampe", [0, y - 0.045, out + 0.01], [0, -1, 0]),
  ];
}

const W = 0.6, H = 0.6, Y = 1.61;

export default defineAsset({
  id: "schild-erzaehlung",
  budget: { triangles: 3200, size: [0.24, 0.8, W], tolerance: 0.05 },
  build(kit: Kit) {
    kit.ambient({ growth: 0, detail: 0, distance: 0.1, ground: false });
    const board = kit.place(kit.extrude(kit.rect(W - 0.008, H - 0.008, 0.03, 2), { depth: 0.018, bevel: 0.003, segments: 1, rim: 0 }), { at: [0, 0, 0.004] });
    const frame = (w: number, h: number, t: number, r: number, depth: number) => kit.extrude({ outline: kit.rect(w, h, r, 2), holes: [kit.rect(w - 2 * t, h - 2 * t, Math.max(0.004, r - t), 2)] }, { depth, bevel: 0.002, segments: 1, rim: 0 });
    const rim = kit.merge(kit.place(cast(kit, frame(W, H, 0.013, 0.034, 0.027), { wear: 0.9 }), { at: [0, 0, 0] }), kit.rivets([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => [x * (W / 2 - 0.04), y * (H / 2 - 0.04), 0.022]), { radius: 0.0085, segments: 5 }));
    const text = (line: string, height: number, y: number) => kit.place(lettering(kit, line, { height, depth: 0.004 }), { at: [0, y, 0.0215] });
    const face = (glad: boolean, x: number, y: number, turn: number) => kit.place(kit.extrude(mask(0.135, glad), { depth: 0.006, bevel: 0 }), { at: [x, y, 0.0215], rotate: [0, 0, turn] });
    // Darunter klein der Text des Exponats als drei Striche
    const small = [[0.4, -0.155], [0.4, -0.185], [0.26, -0.215]].map(([l, y]) => kit.place(kit.bevelBox(l, 0.009, 0.004, { bevel: 0 }), { at: [l / 2 - 0.2, y, 0.0225] }));
    const raised = kit.merge(face(true, -0.075, 0.165, 11), face(false, 0.08, 0.145, -10), text("BÜHNE DER", 0.05, 0.0), text("ERZÄHLUNG", 0.05, -0.085), ...small);
    const plate = kit.group(kit.mesh(cast(kit, board, { wear: 0.4 }), "holz-dunkel"), kit.mesh(rim, "messing"), kit.mesh(kit.paint(raised, { tone: 0.35 }), "papier"));
    // Unten steht es an zwei Klötzchen etwas ab, damit man es im Gehen lesen kann
    plate.position.set(0, Y, 0.012); plate.rotation.set(-0.02, 0, 0.006);
    const all = kit.group(plate, ...pictureLamp(kit), kit.hotspot("hotspot-schild-erzaehlung", kit.place(kit.bevelBox(W + 0.08, H + 0.08, 0.1, { bevel: 0 }), { at: [0, Y, 0.05] })), kit.marker("anchor", "schild-erzaehlung", [0, Y, 0.05], [0, 0, 1]));
    all.rotation.y = -Math.PI / 2;
    return kit.group(all);
  },
});
