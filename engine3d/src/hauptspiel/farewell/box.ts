// Box der Mutter: Cura hält sie von Anfang an vor sich, reicht sie Vita, einen Augenblick halten beide sie, dann nimmt Vita sie zu
// sich und trägt sie an ihre abgewandte Seite. Die Box ist das Asset des Raums, hier steht nur, wo sie ist und wer sie greift.
import { MathUtils, Vector3, type Object3D } from "three/webgpu";
import type { ActorView } from "../../world/actorTypes.ts";
import { createArms, createBasket, createBelt, type Arms, type Grip } from "./hold.ts";

const { smootherstep, clamp } = MathUtils;
/** Griff an der schmalen Seite [Abstand zur Mitte, Höhe]. `apart`: Cura fasst hinten, Vita vorn, so passen vier Hände daran. */
const GRIP = { side: 0.1085, up: 0.026, apart: 0.04, /** So steil zeigen die Finger nach unten */ down: 0.75 } as const;
/** Standfläche der Box vor den Schultern [nach vorn, nach oben] in Metern */
const HOLD = { mother: [0.205, -0.25], vita: [0.2, -0.255] } as const;
/** Ort der Übergabe: Anteil des Wegs von Cura zu Vita, Höhe unter ihren Schultern */
const MEET = { share: 0.565, up: -0.215 } as const;
/** An ihrer abgewandten Seite hinter dem Rock [zur Seite, nach oben, nach vorn], von den Schultern aus */
const BEHIND = [-0.2, -0.42, -0.06] as const;
/** Vorbeugen in Grad: So weit, dass bei der Übergabe alle vier Hände wirklich an der Box liegen */
const LEAN = { mother: 15, vita: 19 } as const;
/** So weit (m) streckt Cura sie höchstens von sich. Solange sie noch geht, bleibt die Box dadurch in ihren Händen. */
const STRETCH = 0.265;
/** Zeiten (s). `give` zählt ab dem Augenblick, in dem die Box laut Kern Vita gehört, `both`: So lange halten beide sie. */
export const HANDOVER = { offer: 1.1, give: 3.3, both: [0.95, 1.95], stow: 1.7 } as const;
const [TOGETHER, ALONE] = HANDOVER.both;
export type Holder = "mother" | "vita" | "none";

/** Stand der Übergabe nach `s` Sekunden: wer wie fest hält (0 bis 1), wie weit die Hände noch offen sind, wo die Box ist */
export const handover = (s: number) => ({
  mother: 1 - smootherstep(s, ALONE + 0.1, ALONE + 1.05), motherOpen: smootherstep(s, ALONE, ALONE + 0.4),
  vita: smootherstep(s, 0, TOGETHER - 0.1), vitaOpen: 1 - smootherstep(s, TOGETHER - 0.45, TOGETHER),
  toVita: smootherstep(s, ALONE + 0.15, HANDOVER.give),
});

/** `belt`: Vitas Gürtel merkt sich, wo der Kolben beim Laden hängt. Kommt der Platz später wieder, stünde sie mitten in einer Bewegung. */
export function createGift(box: Object3D, mother: ActorView, vita: ActorView, belt = createBelt(vita.root)) {
  const arms = { mother: createArms(mother.root), vita: createArms(vita.root) }, basket = createBasket(mother.root), grip: Grip = { at: new Vector3(), out: new Vector3(), fingers: new Vector3(), closed: 0 };
  const from = new Vector3(), to = new Vector3(), meet = new Vector3(), spot = new Vector3();
  /** Sekunden: Cura reicht sie, Vita nimmt sie, sie ist verstaut */
  let offered = 0, given = 0, stowed = 0, missed = 0;

  /** Von den Schultern aus [nach vorn, nach oben, zur Seite], im Bezug der Figur */
  const beside = (who: "mother" | "vita", out: Vector3, [far, up, side]: readonly [number, number, number]): Vector3 => {
    const { y } = (who === "mother" ? mother : vita).root.rotation;
    return arms[who].chest(out).add(spot.set(side * Math.cos(y) + far * Math.sin(y), up, far * Math.cos(y) - side * Math.sin(y)));
  };
  /** Beide Hände an die schmalen Seiten. `end`: −1 hinten, 1 vorn, `open`: noch 0 bis 1 davon entfernt, `near`: Anteil der zugewandten Hand */
  const grasp = (who: Arms, end: number, share: number, open: number, near = 1) => {
    for (const arm of who.arms) {
      const side = -arm.x * end, own = arm.x > 0 ? share * near : share;
      grip.out.set(side, 0, 0).applyQuaternion(box.quaternion);
      grip.closed = 1 - open;
      grip.fingers.set(0, -GRIP.down, -end).normalize().applyQuaternion(box.quaternion);
      grip.at.set(side * (GRIP.side + 0.055 * open), GRIP.up, end * GRIP.apart).applyQuaternion(box.quaternion).add(box.position);
      const by = arm.reach(grip, own);
      if (own === 1) missed = Math.max(missed, by);
    }
  };
  const step = (now: number, on: boolean, dt: number, length: number, snap: boolean) => clamp(snap ? Number(on) * length : now + (on ? dt : -dt), 0, length);
  const place = (toVita: number, offer: number, stow: number) => {
    const [side, up, far] = BEHIND;
    beside("mother", from, [HOLD.mother[0], HOLD.mother[1], 0]);
    beside("vita", to, [HOLD.vita[0], HOLD.vita[1], 0]);
    meet.copy(mother.root.position).lerp(vita.root.position, MEET.share).setY((from.y + to.y) / 2 + 0.2525 + MEET.up);
    meet.sub(from).clampLength(0, STRETCH + (1 - STRETCH) * toVita).add(from);
    to.lerp(beside("vita", box.position, [far, up, side]), stow);
    box.position.copy(from).lerp(meet, offer).lerp(to, toVita);
    box.rotation.y = mother.root.rotation.y;
  };
  return {
    /** Größter Abstand (m) einer zugreifenden Hand von ihrem Griff im letzten Bild */
    get missed() { return missed; },
    /** `offers`: Cura streckt sie Vita schon hin. `snap`: ohne Übergang */
    update(dt: number, holder: Holder, offers: boolean, snap: boolean) {
      const own = holder !== "mother", { give, offer: long, stow: tuck } = HANDOVER;
      offered = step(offered, offers || own, dt, long, snap);
      // Wer schnell weiterklickt, bekommt die ganze Übergabe, nur zügiger.
      given = step(given, own, holder === "none" ? dt * 2.2 : dt, give, snap);
      stowed = step(stowed, holder === "none" && given === give, dt, tuck, snap);
      const hold = handover(given), offer = smootherstep(offered, 0, long), away = 1 - smootherstep(stowed, tuck * 0.7, tuck), one = 1 - smootherstep(stowed, 0, tuck * 0.45);
      missed = 0;
      place(hold.toVita, offer, smootherstep(stowed, 0, tuck * 0.8));
      belt.before(hold.vita * one);
      arms.mother.lean(LEAN.mother * offer * hold.mother);
      arms.vita.lean(LEAN.vita * hold.vita * (1 - hold.toVita));
      grasp(arms.mother, -1, hold.mother, hold.motherOpen);
      basket.hang(hold.mother);
      grasp(arms.vita, 1, hold.vita * away, hold.vitaOpen, one);
      belt.after(hold.vita * one);
      box.visible = stowed < tuck;
      if (given > 0 && given < give) vita.lookAt(given < ALONE + 0.5 ? box.position : meet.copy(mother.root.position).setY(mother.root.position.y + 1.4));
    },
  };
}
