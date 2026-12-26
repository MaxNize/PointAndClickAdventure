// Eine Übergabe (`gives`, FA-E-41): Wo ist der Gegenstand, und wer greift ihn wie fest? Erst hält ihn der Geber vor sich, dann halten ihn
// einen Augenblick beide, dann nimmt ihn der Nehmer zu sich und steckt ihn ein. Alles in der Welt, die Zeit gibt index.ts.
import { Box3, MathUtils, Quaternion, Vector3, type Object3D } from "three/webgpu";
import type { ActorView } from "../../../../world/actorTypes.ts";
import type { HeldPlace } from "../../../../world/held.ts";
import type { Give } from "../../../../world/sceneSchema.ts";
import { aheadOf, putUnder } from "./aloft.ts";
import type { Carrier } from "./carrier.ts";
import { createHang, type Hang } from "./hang.ts";
import type { Grip } from "./hold.ts";
import { createSteady } from "./steady.ts";

const { smootherstep, clamp } = MathUtils, UP = new Vector3(0, 1, 0);
/** Griff an der schmalen Seite in Metern. `two` und `one`, mit beiden Händen und mit einer: `inset` so weit in die Wand, `up` über der Standfläche (eine Hand umfasst ihn höher, statt am Rand zu tragen), `down` und `toward`: So steil zeigen die Finger nach unten und zur Wand hin. `apart`: Der Geber fasst hinten, der Nehmer vorn, so passen vier Hände daran. `most`: Anteil an Höhe und halber Tiefe kleiner Dinge. `middle`: Tiefes fasst, wer es allein trägt, um diesen Anteil weiter zur Mitte, weiter reichen Vitas Arme nicht */
const GRIP = { two: { inset: -0.0009, up: 0.018, down: 0.7, toward: 0.3, apart: 0.048 }, one: { inset: 0.0011, up: 0.08, down: 0.75, toward: 0, apart: 0.04 }, most: 0.475, middle: 0.6 } as const;
/** Standfläche vor den Schultern [nach vorn, nach oben], mit einer Hand dazu so weit zu deren Seite. `room`: So viel Platz ist zum Körper hin. Tieferes, etwa ein großes Buch, hält man mit beiden Händen weiter von sich */
const HOLD = { from: [0.205, -0.25], to: [0.2, -0.255], side: 0.07, room: 0.085 } as const;
/** Ort der Übergabe: Anteil des Wegs vom Geber zum Nehmer (`two`: mit beiden Händen fassen sie weiter hinten an), Höhe unter ihren Schultern */
const MEET = { share: 0.565, two: 0.571, up: 0.0375 } as const;
/** Eingesteckt wird hinter der Hüfte [zur Seite, nach oben, nach vorn], von den Schultern aus */
const BEHIND = [0.2, -0.42, -0.06] as const;
/** So lange (s) schwenkt die Blickrichtung des Gebers in die des Nehmers. Licht mit Versatz wechselt dabei die Seite, das darf dauern. */
const SWING = 2;
/** Vorbeugen in Grad. Mit beiden Händen etwas weiter, sonst sind die Arme ganz gestreckt */
const LEAN = { two: { from: 18, to: 22 }, one: { from: 15, to: 19 } } as const;
/** So weit (m) streckt der Geber ihn höchstens von sich. Solange er noch geht, bleibt der Gegenstand dadurch in seiner Hand. */
const STRETCH = 0.265;
/** Zeiten (s). `give` zählt ab `given`, `both`: So lange halten ihn beide. */
export const HANDOVER = { offer: 1.1, give: 3.3, both: [0.95, 1.95], stow: 1.7 } as const;
/** Mit einer Hand geht alles rascher: 1,7 s hinüber, 0,8 s einstecken. */
const QUICK = { give: 1.7 / HANDOVER.give, stow: 0.8 / HANDOVER.stow } as const;
const [TOGETHER, ALONE] = HANDOVER.both;
/** Mitte des Augenblicks, in dem ihn beide halten, in Sekunden nach `given` */
export const meetingAt = ({ from, to }: Hands) => ((TOGETHER + ALONE) / 2) * (from === "beide" || to === "beide" ? 1 : QUICK.give);
/** Wer schnell weiterklickt, bekommt die ganze Übergabe, nur zügiger. */
const HASTE = 2.2;

/** Stand der Übergabe nach `s` Sekunden: wer wie fest hält (0 bis 1), wie weit die Hände noch offen sind, wo der Gegenstand ist */
export const handover = (s: number) => ({
  from: 1 - smootherstep(s, ALONE + 0.1, ALONE + 1.05), fromOpen: smootherstep(s, ALONE, ALONE + 0.4),
  to: smootherstep(s, 0, TOGETHER - 0.1), toOpen: 1 - smootherstep(s, TOGETHER - 0.45, TOGETHER), across: smootherstep(s, ALONE + 0.15, HANDOVER.give),
});
/** Einstecken nach `s` Sekunden, rückwärts ist es das Hervorholen. `near`: Griff der Hand auf der anderen Seite, sie lässt zuerst los */
const tucked = (s: number) => ({ at: smootherstep(s, 0, HANDOVER.stow * 0.8), grip: 1 - smootherstep(s, HANDOVER.stow * 0.7, HANDOVER.stow), near: 1 - smootherstep(s, 0, HANDOVER.stow * 0.45) });

export type Hands = { from: "beide" | "links" | "rechts"; to: "beide" | "links" | "rechts" };
export const handsOf = ({ hands }: Pick<Give, "hands">): Hands => (Array.isArray(hands) ? { from: hands[0], to: hands[1] } : { from: hands, to: hands });
/** Was laut Spielstand gilt */
export type Stand = { /** Jemand hat ihn. */ shown: boolean; /** Der Geber streckt ihn hin. */ offers: boolean; /** Er gehört dem Nehmer. */ given: boolean; /** Er soll weg sein. */ stowed: boolean; /** Er soll oben sein. */ raised?: boolean };
type Side = "from" | "to";
export type Holder = { view: ActorView; carrier: Carrier };
/** −1 für die Hand `_l`, 1 für `_r`. Mit beiden Händen verschwindet er auf der Seite von `_l`. */
const signOf = (hands: Hands[Side]) => (hands === "rechts" ? 1 : -1);

/** Größe im eigenen Bezug und sein tiefster Punkt unter dem Ursprung. In der Welt wären in einem um 90° gedrehten Raum Breite und Tiefe vertauscht. */
function sizeOf(item: Object3D): { size: Vector3; foot: number } {
  const { parent } = item, turn = item.quaternion.clone();
  item.parent = null; item.quaternion.identity();
  const box = new Box3().setFromObject(item), size = box.getSize(new Vector3()), foot = box.isEmpty() ? 0 : box.min.y - item.position.y;
  item.parent = parent; item.quaternion.copy(turn);
  item.updateWorldMatrix(true, true);
  return { size, foot };
}

/** `item`: der Gegenstand im Raum, der Ursprung ist die Mitte seiner Standfläche oder liegt darüber wie beim Splitter. Ohne `taker` trägt `from` ihn nur. */
export function createPass(item: Object3D, hands: Hands, from: Holder, taker?: Holder, raise: Pick<NonNullable<Give["raise"]>, "to" | "ms"> = { to: 1, ms: 1 }) {
  const alone = taker === undefined, to = taker ?? from, two = hands.from === "beide" || hands.to === "beide";
  const speed = two ? { give: 1, stow: 1 } : { give: 1 / QUICK.give, stow: 1 / QUICK.stow }, { size, foot } = sizeOf(item);
  const at = two ? GRIP.two : GRIP.one, lean = two ? LEAN.two : LEAN.one, grip = { side: size.x / 2 - at.inset, up: foot + Math.min(at.up, size.y * (two ? GRIP.most : 0.4)), apart: Math.min(at.apart, (size.z / 2) * GRIP.most) };
  const ahead = two ? Math.max(0, size.z / 2 - HOLD.room) : 0, who = { from, to }, self = {}, free = createHang(hands.to !== "links");
  const steady = { from: createSteady(from.view.root, from.carrier.arms.chest), to: createSteady(to.view.root, to.carrier.arms.chest) }, calm = { at: new Vector3(), ahead: new Vector3() };
  const world = { at: new Vector3(), turn: new Quaternion() }, start = new Vector3(), end = new Vector3(), meet = new Vector3(), spot = new Vector3(), high = new Vector3(), parent = new Quaternion(), hold: Grip = { at: new Vector3(), out: new Vector3(), fingers: new Vector3(), closed: 0 };
  /** Sekunden: hervorgeholt, hingestreckt, übergeben, eingesteckt. `raised`: gehoben, 0 bis 1. `middle`: so weit fasst er ihn zur Mitte hin */
  let drawn = 0, offered = 0, passed = 0, stowed = 0, raised = 0, swung = 0, missed = 0, middle = { from: 0, to: ahead > 0 ? GRIP.middle : 0 };

  const farOf = ({ view: { root }, carrier: { arms } }: Holder) => aheadOf(arms, root.position.y + raise.to + foot - arms.chest(high).y), far = { from: farOf(from), to: farOf(to) };

  const yawOf = (side: Side) => who[side].view.root.rotation.y;
  /** Von den Schultern aus [nach vorn, nach oben, zur Seite], im Bezug der Figur */
  const beside = (side: Side, out: Vector3, far: number, up: number, across: number): Vector3 => {
    const y = yawOf(side);
    return who[side].carrier.arms.chest(out).add(spot.set(across * Math.cos(y) + far * Math.sin(y), up, far * Math.cos(y) - across * Math.sin(y)));
  };
  /** Wo ihn jemand vor sich hält, `away` 1: eingesteckt. Alle Höhen in der Hand kommen von hier. */
  const held = (side: Side, out: Vector3, away: number): Vector3 => {
    const [near, up] = HOLD[side], sign = signOf(hands[side]), [across, low, back] = BEHIND;
    const aside = hands[side] === "beide" ? 0 : sign * HOLD.side;
    beside(side, out, near + ahead, up - foot, aside);
    if (raised > 0) out.lerp(beside(side, high, far[side], 0, aside).setY(who[side].view.root.position.y + raise.to), smootherstep(raised, 0, 1));
    return away > 0 ? out.lerp(beside(side, meet, back, low - foot, sign * across), away) : out;
  };
  /** Hände an die schmalen Seiten. `end`: −1 der Geber hinten, 1 der Nehmer vorn, `open`: noch 0 bis 1 davon entfernt */
  const grasp = (side: Side, end: number, share: number, open: number, near: number) => {
    const sign = signOf(hands[side]);
    hold.under = hands[side] === "beide";
    for (const arm of who[side].carrier.arms.arms) {
      if (hands[side] !== "beide" && arm.x !== sign) continue;
      const out = -arm.x * end, own = arm.x === sign ? share : share * near;
      hold.out.set(out, 0, 0);
      hold.closed = 1 - open;
      hold.fingers.set(-out * at.toward, -at.down, -end).normalize();
      hold.at.set(out * (grip.side + 0.055 * open), grip.up, end * grip.apart * (1 - middle[side]));
      if (hands[side] !== "beide") putUnder(hold, out, end, foot, smootherstep(raised, 0, 1));
      for (const way of [hold.out, hold.fingers, hold.at]) way.applyQuaternion(world.turn);
      hold.at.add(world.at);
      const by = arm.reach(hold, own);
      if (own === 1) missed = Math.max(missed, by);
    }
  };
  const looks = (side: Side) => spot.set(Math.sin(yawOf(side)), 0, Math.cos(yawOf(side)));
  /** Ort ohne das Wippen dessen, der ihn hält, und dessen Blickrichtung */
  const settle = (dt: number, fresh: boolean, across: number) => {
    const a = steady.from(dt, fresh), b = steady.to(dt, fresh);
    a.multiplyScalar(1 - across).add(b.multiplyScalar(across));
    // Gehoben zählt die Höhe über dem Boden, da wippt nichts, was zu glätten wäre.
    a.y *= 1 - smootherstep(raised, 0, 1);
    calm.at.copy(world.at).add(a);
    // Beide sehen sich an: Die Richtung geht über null, das Licht also durch den Gegenstand und nicht außen herum.
    swung = clamp(fresh ? Number(across > 0) * SWING : swung + (across > 0 ? dt : -dt), 0, SWING);
    const share = smootherstep(swung, 0, SWING);
    calm.ahead.copy(looks("from")).multiplyScalar(1 - share).addScaledVector(looks("to"), share);
  };
  /** Setzt ihn an seinen Ort. Nach der Übergabe dreht er sich mit dem Nehmer. */
  const place = (across: number, offer: number, away: Record<Side, number>) => {
    const toYaw = yawOf("to") + Math.PI, fromYaw = alone ? toYaw : yawOf("from");
    held("to", end, away.to);
    if (alone) world.at.copy(end);
    else {
      held("from", start, away.from);
      meet.copy(who.from.view.root.position).lerp(who.to.view.root.position, two ? MEET.two : MEET.share).setY((start.y + end.y) / 2 + MEET.up);
      meet.sub(start).clampLength(0, STRETCH + (1 - STRETCH) * across).add(start);
      world.at.copy(start).lerp(meet, offer).lerp(end, across);
    }
    world.turn.setFromAxisAngle(UP, fromYaw + MathUtils.euclideanModulo(toYaw - fromYaw + Math.PI, 2 * Math.PI) * across - Math.PI * across);
    item.position.copy(world.at); item.quaternion.copy(world.turn);
    if (!item.parent) return;
    item.parent.updateWorldMatrix(true, false);
    item.parent.worldToLocal(item.position);
    item.quaternion.premultiply(item.parent.getWorldQuaternion(parent).invert());
  };
  /** Was die Übergabe in diesem Bild von einem Halter will */
  const take = (side: Side, share: number, open: number, { grip: firm, near }: ReturnType<typeof tucked>, lean: number, hang?: Hang) => {
    if (share <= 0 && !hang) return;
    const needs = (hand: "links" | "rechts") => (hands[side] === "beide" || hands[side] === hand ? share * near : 0);
    who[side].carrier.want(self, { left: needs("links"), right: needs("rechts"), hang, lean, grasp: () => grasp(side, side === "to" ? 1 : -1, share * firm, open, near) });
  };
  /** Erst hervorholen, dann heben. Eingesteckt beginnt es von vorn. */
  const lift = (on: boolean, dt: number, snap: boolean) => { raised = snap ? Number(on) : drawn === 0 ? 0 : clamp(raised + ((on && drawn === HANDOVER.stow ? 1 : -1) * dt * 1000) / raise.ms, 0, 1); };
  const step = (now: number, on: boolean, dt: number, length: number, snap: boolean) => clamp(snap ? Number(on) * length : now + (on ? dt : -dt), 0, length);
  /** Dreht die Zeiten weiter. Erst ist er hervorgeholt, dann wandert er, dann wird er eingesteckt. */
  const advance = (dt: number, { shown, offers, given, stowed: away }: Stand, snap: boolean) => {
    const { offer, give, stow } = HANDOVER, fast = dt * speed.give, slow = dt * speed.stow;
    // Ist er eingesteckt und vergessen, etwa weil eine Marke endete, kommt er nicht noch einmal hervor.
    if (!shown && stowed > 0) { drawn = offered = passed = stowed = 0; free.reset(); }
    drawn = step(drawn, shown, slow, stow, snap);
    const ready = drawn === stow, own = given && ready;
    offered = step(offered, own || (offers && ready), fast, offer, snap);
    free.step(dt, ready && offers, own || passed > 0, snap);
    passed = step(passed, own, away ? fast * HASTE : fast, give, snap);
    stowed = step(stowed, away && passed === give, slow, stow, snap);
  };
  const carry = () => {
    const out = tucked(HANDOVER.stow - drawn);
    place(1, 0, { from: 0, to: out.at });
    take("to", 1, 0, out, 0);
  };
  const pass = () => {
    const now = handover(passed), offer = smootherstep(offered, 0, HANDOVER.offer), out = tucked(HANDOVER.stow - drawn), put = tucked(stowed);
    if (ahead > 0) middle = { from: GRIP.middle * (1 - offer), to: GRIP.middle * now.across };
    place(now.across, offer, { from: out.at, to: put.at });
    take("from", now.from, now.fromOpen, out, lean.from * offer * now.from);
    take("to", now.to, now.toOpen, put, lean.to * now.to * (1 - now.across), free.at(put.near));
    if (passed <= 0 || passed >= HANDOVER.give) return;
    to.view.lookAt(passed < ALONE + 0.5 ? spot.copy(world.at) : spot.copy(from.view.root.position).add(high.set(0, 1.4, 0)));
  };
  const holder = () => (passed > ALONE ? to : from);
  return {
    /** Größter Abstand (m) einer zugreifenden Hand von ihrem Griff im letzten Bild, nach `Carrier.settle` */
    get missed() { return missed; },
    /** Wer ihn hält */
    get by(): Object3D { return holder().view.root; },
    /** Ort in der Welt, `undefined`: Er ist nicht zu sehen. */
    get at(): Vector3 | undefined { return item.visible ? world.at : undefined; },
    /** Derselbe Ort, aber ruhig: für Licht, das daran hängt */
    get calm(): HeldPlace | undefined { return item.visible ? calm : undefined; },
    /** Setzt den Gegenstand an seinen Ort, zugegriffen wird erst mit `Carrier.settle`. `dt` auf der Uhr des Spielkerns, bei 0 greifen die Hände trotzdem. `snap`: ohne Übergang */
    update(dt: number, stand: Stand, snap: boolean) {
      const fresh = snap || !drawn;
      missed = 0;
      advance(dt, stand, snap);
      lift(stand.raised ?? false, dt, snap);
      item.visible = drawn > 0 && stowed < HANDOVER.stow;
      if (!item.visible) return;
      if (alone) carry(); else pass();
      settle(dt, fresh, alone ? 1 : handover(passed).across);
      item.visible = holder().view.root.visible;
    },
  };
}
export type Pass = ReturnType<typeof createPass>;
