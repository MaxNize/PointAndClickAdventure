// Eine Figur, die etwas hält (FA-E-41). Mehrere Übergaben dürfen dieselbe Figur führen, etwa eine, die gerade läuft, und eine, von der noch
// nichts zu sehen ist. Deshalb sagt jede je Bild nur, was sie will. Bewegt wird die Figur danach genau einmal, sonst nähme die eine
// zurück, was die andere tut: den Kolben vom Gürtel, den Arm vom Griff.
import type { Object3D } from "three/webgpu";
import type { Hang } from "./hang.ts";
import { createArms, createBasket, createBelt } from "./hold.ts";

export type Want = {
  /** Wie sehr die Hand `_l` und `_r` gebraucht wird, 0 bis 1: So weit weicht aus, was sonst darin ist. */ left: number; right: number;
  /** Bevor sie zugreift, hängt die Hand `_r` an die Schlaufe, was sie hält. `hand`: so weit ist sie dort, `loop`: so weit hängt es, je 0 bis 1 */ hang?: Hang;
  /** Vorbeugen in Grad */ lean: number;
  /** Greift zu, nach dem Vorbeugen */ grasp(): void;
};

/** `root` in Ruhe: Der Gürtel merkt sich, wie das Gelenk in der Bindehaltung liegt. */
export function createCarrier(root: Object3D) {
  const arms = createArms(root), belt = createBelt(root), basket = createBasket(root);
  /** Wer zuerst griff, steht vorn. Greifen zwei mit derselben Hand, führt sie, wer später kam. Er beginnt bei 0, also springt nichts. */
  const wants = new Map<unknown, Want | undefined>();
  return {
    arms,
    /** Gilt für dieses Bild. `by`: die Übergabe */
    want(by: unknown, want: Want) { wants.set(by, want); },
    /** Einmal je Bild, wenn alle Übergaben gerechnet sind. false: Niemand will mehr etwas von ihr. */
    settle(): boolean {
      for (const [by, want] of wants) if (!want) wants.delete(by);
      const now = [...wants.values()] as Want[], most = (of: "left" | "right" | "lean") => Math.max(0, ...now.map((w) => w[of])), hangs = belt.hasLoop ? now.flatMap((w) => w.hang ?? []) : [], right = Math.max(most("right"), ...hangs.map((h) => h.loop)), own = arms.arms.find((a) => a.x === 1);
      if (own) belt.bring(own, Math.max(0, ...hangs.map((h) => h.hand)));
      belt.before(right);
      arms.lean(most("lean"));
      for (const want of now) want.grasp();
      basket.hang(most("left"));
      belt.after(right);
      for (const by of wants.keys()) wants.set(by, undefined);
      return now.length > 0;
    },
  };
}
export type Carrier = ReturnType<typeof createCarrier>;
