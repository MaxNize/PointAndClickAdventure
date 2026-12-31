// Alle Effekte eines Raums: baut sie aus world3d/<raum>/emitters.json, sucht ihre Knoten und reicht ihnen je Bild Zeit,
// Stärke, Stöße und Licht. Ist der Raum unsichtbar, rechnet hier nichts. Kommt er zurück, holt jeder Effekt nach, was
// noch leben würde, der Dampf steht also schon in der Luft.
import { Color, Group, Quaternion, Raycaster, Vector3, type Light, type Object3D } from "three/webgpu";
import { createFlywheel } from "../../world/flywheel.ts";
import { seedOf } from "../../world/motions.ts";
import type { Emitter } from "../../world/schema.ts";
import { METERS_PER_UNIT } from "../../world/roomFrame.ts";
import { DEFAULT_OUTLINE } from "../../world/roomShape.ts";
import type { Stage, StageRoom } from "../../world/stage.ts";
import { crossings } from "./emission.ts";
import type { Flash, createFlashes } from "./flashes.ts";
import { addAir } from "../../render/baked/air.ts";
import { FLASH } from "../light/slots.ts";
import greyPoints from "./greyPoints.json" with { type: "json" };
import { createLightSample, sampleLights } from "./lightSample.ts";
import { undoing } from "../../world/steps.ts";
import { preparing } from "./noise.ts";
import { EFFECTS, TEXTURES } from "./registry.ts";
import type { Shading } from "./shading.ts";
import type { Effect } from "./types.ts";

/** Ersatzpunkte, solange die GLB mit dem Knoten fehlt. `to` ist die Richtung, Vorgabe nach oben. */
const GREY = greyPoints as unknown as Record<string, Record<string, { at: [number, number, number]; to?: [number, number, number] }> | undefined>;

type Running = {
  name: string; node: string; effectName: string; effect: Effect; phase?: string; at?: number;
  wheel: ReturnType<typeof createFlywheel>; origin: Vector3; direction: Vector3; flash?: Flash; hits: number[]; turns: number; epoch: number;
};

/** Lief die Phase seit dem letzten Bild weiter? Ein Sprung (andere `epoch`) schlägt nicht. */
const moved = (r: Pick<Running, "turns" | "epoch">, phase: Pick<Running, "turns" | "epoch">) => phase.epoch === r.epoch && phase.turns > r.turns;

export type RoomEffects = {
  /** Wurzel im Durchgang „glow“ */
  root: Group;
  /** Gibt zurück, ob im Durchgang „glow“ etwas zu zeichnen ist. */
  update(time: number): boolean;
  /** Flimmert hier in diesem Bild heiße Luft? */
  readonly heat: boolean;
  dispose(): void;
};

type Options = {
  stage: Stage; room: StageRoom; shading: Shading; flashes: ReturnType<typeof createFlashes>; amount: number; wanted: (effect: string) => boolean;
  /** Je Bild gefragt: Zeigt der Schalter diesen Effekt gerade? */ allowed?: (effect: string) => boolean;
};
/** Licht ohne Ort und Richtung */
const isAmbient = (l: Light) => (l as { isAmbientLight?: boolean }).isAmbientLight === true || (l as { isHemisphereLight?: boolean }).isHemisphereLight === true;
const release = (running: readonly Running[]) => { for (const { effect } of running) { effect.object.removeFromParent(); effect.dispose(); } };

/** Der Effekt nimmt sich die Textur selbst, `lease` hält sie nur bis dahin. */
const made = (build: () => Effect, lease: { release(): void } | undefined): Effect => { try { return build(); } finally { lease?.release(); } };

/** Vor einer nahen Kamera macht ein Zeitspiel Dampf dünner. */
const thinOf = ({ drives }: StageRoom, emitter: string) => drives.thin.get(emitter) ?? 1;

/** Je Effekt ein Schritt. Scheitert einer oder bricht jemand ab, sind auch die schon gebauten wieder weg. */
export function startingRoomEffects(options: Options): Generator<string, RoomEffects> {
  const running: Running[] = [];
  return undoing(createRoomEffects(options, running), () => release(running));
}

/** `running`: leer. Wirft der Aufbau, steht darin, was schon gebaut ist. */
function* createRoomEffects({ stage, room, shading, flashes, amount, wanted, allowed = () => true }: Options, running: Running[]): Generator<string, RoomEffects> {
  const root = new Group(), light = createLightSample(), turn = new Quaternion(), parent = new Quaternion();
  root.matrixAutoUpdate = false;
  room.group.updateWorldMatrix(true, true);
  const outline = room.world.frame.outline ?? DEFAULT_OUTLINE, xs = outline.map((p) => p[0] * METERS_PER_UNIT), ys = outline.map((p) => p[1] * METERS_PER_UNIT);
  const inside = { min: [Math.min(...xs), 0, Math.min(...ys)] as [number, number, number], max: [Math.max(...xs), room.world.frame.height, Math.max(...ys)] as [number, number, number] };

  /** Lage und Richtung (+Z des Knotens, wie `kit.marker` ihn setzt) raumlokal, sonst der Ersatzpunkt */
  const locate = (name: string, origin: Vector3, direction?: Vector3): boolean => {
    const node = room.node(name);
    if (!node) {
      const grey = GREY[room.id]?.[name];
      if (grey) { origin.set(...grey.at); direction?.set(...(grey.to ?? [0, 1, 0])).normalize(); }
      return grey !== undefined;
    }
    room.group.worldToLocal(node.getWorldPosition(origin));
    direction?.set(0, 0, 1).applyQuaternion(node.getWorldQuaternion(turn).premultiply(room.group.getWorldQuaternion(parent).invert())).normalize();
    return true;
  };

  /** Der Strahl trifft auch Ausgeblendetes, etwa Teile des Graukastens. */
  const shown = (o: Object3D | null): boolean => !o || (o.visible && shown(o.parent));
  /**
   * Zuerst zählt das Asset, an dem der Knoten hängt (Schale über Becken), sonst alles im Raum. Ein Wasserspiegel gilt als
   * Fläche. Näher als 10 cm ist es das Teil, von dem der Tropfen fällt. Klickkörper liegen auf einer eigenen Ebene.
   */
  const below = (node: string) => (point: Vector3): number => {
    room.group.updateWorldMatrix(true, true);
    const ray = new Raycaster(room.group.localToWorld(point.clone()), new Vector3(0, -1, 0), 0.1), own = room.world.assets.flatMap((a) => (room.asset(a.id)?.node(node) ? [room.asset(a.id)!.root] : []));
    const hit = [...own, room.group].map((o) => ray.intersectObject(o, true).find((h) => shown(h.object))).find((h) => h !== undefined);
    return hit ? point.y - hit.distance : 0;
  };

  /** Baut einen Effekt und sucht seinen Knoten. Fehlt etwas, bleibt er aus. */
  const start = function* (name: string, emitter: Emitter): Generator<string, Running | undefined> {
    const factory = EFFECTS[emitter.effect];
    if (!factory) { console.error(`effects.unknown: Effekt „${emitter.effect}“ (${room.id}, ${name}) ist nicht gebaut. Es gibt: ${Object.keys(EFFECTS).join(", ")}`); return undefined; }
    const texture = TEXTURES[emitter.effect], lease = texture && (yield* preparing<{ dispose(): void }>(texture));
    const effect = made(() => factory({ name, emitter, shading, amount, seed: seedOf(name), room: inside, below: below(emitter.node) }), lease), ramp = effect.ramp ?? { up: 0, down: 0 };
    const r: Running = {
      name, node: emitter.node, effectName: emitter.effect, effect, wheel: createFlywheel(60, ramp.up, ramp.down), origin: new Vector3(), direction: new Vector3(0, 1, 0), hits: [], turns: 0, epoch: 0,
      ...(emitter.phase === undefined ? {} : { phase: emitter.phase }), ...(emitter.burst ? { at: emitter.burst.at } : {}),
    };
    if (!locate(emitter.node, r.origin, r.direction)) { console.warn(`effects.node-missing: „${emitter.node}“ fehlt in „${room.id}“, „${name}“ bleibt aus`); effect.dispose(); return undefined; }
    running.push(r);
    return r;
  };
  /** Hängt ihn in den Raum oder in den Durchgang „glow“, dazu sein Blitz. */
  const place = (r: Running, emitter: Emitter) => {
    const { name, effect } = r;
    if (effect.flash && emitter.burst) {
      const def = room.world.lights[name];
      r.flash = flashes.add(room.id, def);
      if (!locate(def?.node ?? `light:${name}`, r.flash.position)) r.flash.position.copy(r.origin).y += 0.15;
    }
    if (effect.layer === "scene") { room.group.add(effect.object); stage.prepare(effect.object, room.id); } else root.add(effect.object);
    if (effect.replacesGrey) room.node(`grau:${name}`)?.clear();
  };
  for (const [name, emitter] of Object.entries(room.world.emitters)) {
    const r = wanted(emitter.effect) ? yield* start(name, emitter) : undefined;
    if (!r) continue;
    place(r, emitter);
    yield `Effekt ${name}`;
  }

  // Eine gemeinsame Lampe für alles, was `lamp` hat. Werte aus `lights.<name>` des ersten solchen Effekts, der dort steht.
  const lit = running.filter((r) => r.effect.lamp);
  const lamp = lit.length ? flashes.add(room.id, lit.map((r) => room.world.lights[r.name]).find((l) => l !== undefined)) : undefined;
  const one = { position: new Vector3(), color: new Color() }, mid = new Vector3(), tone = new Color();
  /** Leuchten mehrere zugleich, liegt die Lampe zwischen ihnen und mischt ihre Farben, die hellste zählt am meisten. */
  const shine = (time: number) => {
    if (!lamp) return;
    let sum = 0, best = 0;
    mid.set(0, 0, 0);
    tone.setRGB(0, 0, 0);
    for (const r of lit) {
      const v = r.effect.lamp!(time, one), w = v ** 3;
      best = Math.max(best, v);
      sum += w;
      mid.addScaledVector(one.position, w);
      tone.r += one.color.r * w; tone.g += one.color.g * w; tone.b += one.color.b * w;
    }
    lamp.intensity = lamp.peak * best;
    if (sum <= 0) return;
    lamp.position.copy(mid.divideScalar(sum));
    lamp.color.copy(tone.multiplyScalar(1 / sum));
  };

  /** „glow“ schätzt alle Lampen am Knoten. Im Hauptpass rechnet ein Effekt sie selbst, mit Schatten, ihm fehlt nur das Raumlicht ohne Richtung. */
  const lightFor = ({ layer, air }: Effect, lights: readonly Light[], origin: Vector3) => {
    const at = layer === "glow" ? origin : air;
    if (!at) return;
    sampleLights(layer === "glow" ? lights : lights.filter(isAmbient), at, light);
    addAir(room.group, at, light.ambient);
  };

  let last: number | undefined;
  return {
    root,
    get heat() { return room.group.visible && running.some((r) => r.effectName === "heat" && r.effect.object.visible); },
    update(time) {
      if (!room.group.visible) {
        if (last !== undefined) for (const r of running) if (r.flash) r.flash.intensity = 0;
        if (lamp) lamp.intensity = 0;
        last = undefined;
        return root.visible = false;
      }
      root.visible = true;
      root.matrix.copy(room.group.matrixWorld);
      root.matrixWorldNeedsUpdate = true;
      const lights = stage.lights(room.id).filter((l) => l.name !== FLASH);
      for (const r of running) {
        const { effect } = r, on = room.drives.isOn("emitters", r.name), phase = r.phase === undefined ? undefined : room.drives.phase(r.phase);
        r.wheel.set(on, time, last === undefined);
        let hits: readonly number[] = [];
        if (phase) {
          if (r.at !== undefined && last !== undefined && on && moved(r, phase)) hits = crossings(r.turns, phase.turns, r.at, last, time);
          r.turns = phase.turns; r.epoch = phase.epoch;
        }
        locate(r.node, r.origin, r.direction);
        lightFor(effect, lights, r.origin);
        effect.update({ time, since: last === undefined ? time - effect.memory : Math.max(last, time - effect.memory), level: r.wheel.level(time) * (phase?.level ?? 1) * thinOf(room, r.name), hits, origin: r.origin, direction: r.direction, light });
        if (!allowed(r.effectName)) effect.object.visible = false;
        if (r.flash && effect.flash) {
          r.hits = [...r.hits, ...hits].slice(-4);
          r.flash.intensity = r.flash.peak * Math.max(0, ...r.hits.map((t) => effect.flash!(time - t)));
        }
      }
      shine(time);
      last = time;
      return running.some((r) => r.effect.layer === "glow" && r.effect.object.visible);
    },
    dispose: () => release(running),
  };
}
