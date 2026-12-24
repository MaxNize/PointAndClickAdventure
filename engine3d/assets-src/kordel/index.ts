// Absperrung im Vordergrund: zwei Pfosten mit Messingkugel, dazwischen eine dicke rote Kordel. Links ist sie fest, rechts nur
// lose in die Öse gehängt. Sie pendelt um die linke Öse (`pivot:kordel`), der Haken rechts hat dafür Spiel.
import { defineAsset } from "../kit/index.ts";
import type { V2, V3 } from "../kit/solid.ts";

const POST = 0.475, EYE = 0.695, REACH = 0.032;
/** Kordel zwischen den Hülsen, im `pivot:kordel` gemessen. */
const FROM = 0.052, SPAN = 2 * (POST - REACH), TO = SPAN - 0.066, SAG = 0.145;

export default defineAsset({
  id: "kordel",
  budget: { triangles: 6000, size: [1.19, 0.8, 0.24], tolerance: 0.03 },
  build(kit) {
    kit.ambient({ growth: 0, distance: 0.14, wall: false });
    const lathe = (profile: V2[], segments = 16) => kit.lathe(profile, { segments, bevel: 0 });
    const iron = kit.merge(lathe([[0, 0], [0.118, 0], [0.12, 0.007], [0.112, 0.016], [0.08, 0.03], [0.045, 0.05], [0.028, 0.076], [0, 0.076]], 26), lathe([[0, 0.09], [0.0175, 0.09], [0.0195, 0.2], [0.0165, 0.62], [0, 0.62]], 14));
    const brass = kit.merge(
      lathe([[0, 0.07], [0.026, 0.07], [0.031, 0.077], [0.026, 0.085], [0.022, 0.09], [0.024, 0.1], [0, 0.1]]), lathe([[0, 0.61], [0.02, 0.61], [0.026, 0.617], [0.021, 0.625], [0.0215, 0.665], [0.027, 0.67], [0.027, 0.715], [0.021, 0.721], [0.017, 0.733], [0.02, 0.739], [0, 0.739]]),
      lathe([[0, 0.734], [0.014, 0.736], [0.026, 0.743], [0.0325, 0.756], [0.0345, 0.7675], [0.0325, 0.779], [0.026, 0.791], [0.014, 0.7985], [0, 0.8]], 18),
    );
    /** Öse am Pfosten, zeigt mit `side` zur Mitte. Rechts größer, dort hat der Haken Spiel. */
    const eye = (side: number, r: number) => kit.place(kit.tube(kit.ring(r, 14), 0.0042, { closed: true, radial: 6 }), { at: [side * (0.0255 + r), EYE, 0] });
    const rope: V3[] = Array.from({ length: 13 }, (_, i) => { const t = i / 12; return [FROM + (TO - FROM) * t, -0.004 - SAG * (1 - (2 * t - 1) ** 2), 0]; }), slope = (4 * SAG) / (TO - FROM), up: V3 = [1, -slope, 0], down: V3 = [-1, -slope, 0];
    const cap = (at: V3, dir: V3) => kit.place(lathe([[0, -0.018], [0.008, -0.018], [0.0115, -0.012], [0.02, -0.005], [0.025, 0.004], [0.025, 0.032], [0.028, 0.036], [0.028, 0.042], [0.022, 0.046], [0, 0.046]], 16), { at, up: dir });
    const left = rope[0]!, right = rope[12]!, cord = kit.cord(rope, { radius: 0.021, lay: 7, steps: 7 });
    kit.paint(cord, { tone: 1 }); cord.userData.painted = true;
    // Links ein geschlossener Ring in der Öse, rechts ein offener Haken: Er liegt unten in der Öse und steht hinten über
    const link = kit.place(kit.tube(kit.ring(0.014, 12), 0.0038, { closed: true, radial: 6 }), { at: [0.0215, -0.0045, 0], rotate: [90, 0, 0] });
    const hook = kit.tube([[right[0] + 0.012, right[1] + 0.012, 0], [SPAN - 0.034, 0.012, 0], [SPAN - 0.02, 0.0245, 0], [SPAN - 0.004, 0.0165, 0], [SPAN + 0.0005, -0.002, 0], [SPAN - 0.007, -0.013, 0]], 0.0042, { radial: 7, bend: 0.01 });
    return kit.group(
      ...[-1, 1].flatMap((side) => [kit.mesh(kit.place(iron, { at: [side * POST, 0, 0] }), "gusseisen"), kit.mesh(kit.place(brass, { at: [side * POST, 0, 0] }), "messing")]),
      kit.mesh(kit.merge(kit.place(eye(1, 0.0125), { at: [-POST, 0, 0] }), kit.place(eye(-1, 0.02), { at: [POST, 0, 0] })), "messing"),
      kit.pivot("kordel", [-POST + REACH, EYE, 0], kit.mesh(cord, "samt"), kit.mesh(kit.merge(cap(left, up), cap(right, down), link, hook), "messing")),
    );
  },
});
