// Eigene Bausteine eines Spiels (`own`, FA-E-41): Sie bekommen nur ihre Gruppe im Raum und Zahlen, keine Kamera, keinen Kern, keine Figuren.
import { Group, MathUtils } from "three/webgpu";
import type { BlockSpec } from "../../../../world/blockSpec.ts";
import type { RoomPart } from "../../../../world/context.ts";
import { freeTree } from "../../../../world/freeRoom.ts";
import type { Block, GameBlocks } from "../../../../world/gameExtras.ts";
import type { PlayOf } from "../../../../world/sceneSchema.ts";
import type { Stage, StageRoom } from "../../../../world/stage.ts";
import { curveNow, type Playing, type Since } from "./playing.ts";

type Standing = { group: Group; block: Block; spec: BlockSpec };
export type OwnBlocks = {
  /** Baut die Bausteine dieses Raums, sichtbar: So entstehen ihre Programme mit dem Raum. */ room(room: StageRoom): RoomPart | undefined;
  /** Der Raum ist vorgewärmt, bis zur Szene ist nichts mehr von ihnen zu sehen. */ warmed(room: string): void;
  play(play: PlayOf<"own">, room: string): Playing;
};

/** Zahlen für den Baustein: Vor der Marke und ohne Kurve gilt `rest`, alles bleibt im angemeldeten Bereich. */
export function valuesOf({ curves: limits }: Pick<BlockSpec, "curves">, { curves, mark }: Pick<PlayOf<"own">, "curves" | "mark">, since: Since): Record<string, number> {
  return Object.fromEntries(Object.entries(limits).map(([name, { min, max, rest }]) => [name, MathUtils.clamp((curves[name] && curveNow(curves[name], mark, since)) ?? rest, min, max)]));
}
const restOf = ({ curves }: Pick<BlockSpec, "curves">) => Object.fromEntries(Object.entries(curves).map(([name, { rest }]) => [name, rest]));

export function createOwnBlocks(stage: Pick<Stage, "plan" | "prepare">, { specs = {}, create = {} }: Partial<GameBlocks> = {}): OwnBlocks {
  const standing = new Map<string, Map<string, Standing>>();
  const failed = (name: string, room: string, what: string, error: unknown) => `scene.block-failed: Baustein „${name}“ in „${room}“ ${what}: ${String(error)}`;
  /** Scheitert einer, steht der Raum ohne ihn. */
  const build = (room: StageRoom, name: string, spec: BlockSpec): Standing | undefined => {
    const group = new Group();
    group.name = `baustein:${name}`;
    room.group.add(group);
    try {
      const make = create[name];
      if (!make) throw new Error("angemeldet, aber im Code des Spiels fehlt er");
      const block = make({ group, plan: stage.plan(room.id), prepare: (root) => stage.prepare(root, room.id) });
      return { group, block, spec };
    } catch (error) {
      console.error(failed(name, room.id, "entsteht nicht", error));
      freeTree(group);
      return undefined;
    }
  };
  return {
    room(room) {
      const mine = Object.entries(specs).filter(([, spec]) => spec.room === room.id);
      if (mine.length === 0) return undefined;
      const built = new Map(mine.flatMap(([name, spec]) => { const one = build(room, name, spec); return one ? [[name, one] as const] : []; }));
      standing.set(room.id, built);
      return { dispose() {
        const errors: unknown[] = [];
        standing.delete(room.id);
        // Räumt einer nicht auf, gehen die übrigen trotzdem. Gemeldet wird danach, wie in roomHolders.ts.
        for (const [name, { group, block }] of built) {
          try { block.dispose(); } catch (error) { errors.push(new Error(failed(name, room.id, "räumt nicht auf", error), { cause: error })); }
          freeTree(group);
        }
        if (errors.length) throw errors.length > 1 ? new AggregateError(errors, errors.map((e) => (e as Error).message).join("\n")) : errors[0];
      } };
    },
    warmed(room) { for (const { group } of standing.get(room)?.values() ?? []) group.visible = false; },
    play(play, room) {
      const own = standing.get(room)?.get(play.block);
      if (!own) return { update() {}, end() {} };
      const { group, block, spec } = own, stands = () => standing.get(room)?.get(play.block) === own, step = (dt: number, values: Record<string, number>, now: { t: number; exposure: number }) => {
        try { block.update(dt, values, now); } catch (error) { group.visible = false; throw new Error(failed(play.block, room, "bricht ab", error), { cause: error }); }
      };
      return {
        update({ since, dt, t, exposure }) { group.visible = true; step(dt, valuesOf(spec, play, since), { t, exposure: exposure() }); },
        end() { if (group.visible && stands()) { group.visible = false; step(0, restOf(spec), { t: 0, exposure: 1 }); } },
      };
    },
  };
}
