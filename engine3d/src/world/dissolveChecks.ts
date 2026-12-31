// Prüft, was ein Raum auflöst (FA-E-91): Stoff, Ziel, Ausgangspunkte, das Zurückbleibende, und dass sich nichts in die Quere kommt.
import type { Condition, Room } from "@engine/core/schema/index.ts";
import { evalCondition } from "@engine/core/state/conditions.ts";
import type { DissolveDef } from "./dissolveSchema.ts";
import type { Effects } from "./effects.ts";
import { suggest, type Issue } from "./issues.ts";
import type { ComposedRoom } from "./room3d.ts";
import { allDrives, atoms, type AssetNodes } from "./roomChecks.ts";
import { METERS_PER_UNIT } from "./roomShape.ts";
import type { Room3D } from "./schema.ts";

type GlbNode = { name?: string; children?: number[]; extras?: { fade?: unknown } };
/** `nodes`: Knoten je Asset und Gelenke je Figur aus den Berichten, `tree`: Inhalt der GLB, `player`: Figur, mit der das Spiel beginnt */
export type DissolveModels = { nodes?: AssetNodes; tree?(asset: string): { nodes?: GlbNode[] } | undefined; player?: string | undefined };
type Def = Pick<Room, "characters">;
type Ctx = { room: Room3D; def: Def; models: DissolveModels; nodes: AssetNodes; built: string[]; pending: boolean; add(code: string, key: string, path: string, message: string, level?: Issue["level"]): void };

export const PLAYER = "player";
/** So weit darf das Zurückbleibende neben der Figur stehen (m) */
const BESIDE = 0.02;
/** Mehr Flags und Gegenstände probiert die Prüfung nicht durch */
const MOST = 12;

export function checkDissolves({ room, origins }: ComposedRoom, def: Def, { dissolves }: Pick<Effects, "dissolves">, models: DissolveModels = {}): Issue[] {
  const issues: Issue[] = [], nodes = models.nodes ?? new Map(), assets = room.assets.map((a) => a.id);
  const ctx: Ctx = {
    room, def, models, nodes, built: assets.flatMap((id) => nodes.get(id) ?? []), pending: assets.some((id) => !nodes.has(id)),
    add: (code, key, path, message, level = "error") => void issues.push({ level, code, file: origins.get(key) ?? `world3d/${room.id}/effekte.json`, path, message }),
  };
  for (const { drive, key, path } of allDrives(room)) if (drive.do === "dissolve" && !Object.hasOwn(room.dissolves, drive.dissolve))
    ctx.add("room3d.ref-missing", key, `${path}.dissolve`, `„${drive.dissolve}“ steht nicht unter „dissolves“. ${suggest(drive.dissolve, Object.keys(room.dissolves))}`);
  checkWhen(ctx);
  const seen = new Map<string, string>();
  for (const [name, d] of Object.entries(room.dissolves)) {
    const key = `dissolves.${name}`;
    if (!dissolves.has(d.to)) ctx.add("dissolve.look-unknown", key, `${key}.to`, `Den Stoff „${d.to}“ gibt es in world3d/effekte/aufloesungen.json nicht. ${suggest(d.to, dissolves.keys())}`);
    checkTwice(ctx, key, d, name, seen);
    if (d.actor !== undefined) checkActor(ctx, key, name, d, d.actor);
    else checkModel(ctx, key, d);
  }
  return issues;
}

/** Endet die Sequenz, fallen ihre Flags, und was sich auflöst, stünde wieder heil da (wie bei `near.when` in features/director/nearCheck.ts). */
function checkWhen({ room, add }: Ctx) {
  for (const [name, { when, drives }] of Object.entries(room.signals)) {
    const scene = drives.some((d) => d.do === "dissolve") && atoms(when).find((n) => n.startsWith("f:szene."));
    if (scene) add("room3d.invalid", `signals.${name}`, `signals.${name}.when`, `„${scene.slice(2)}“ gilt nur, solange die Sequenz läuft, danach stünde das Aufgelöste wieder da. Setz im Ablauf ein eigenes Flag und lös darüber aus`);
  }
}

/** Asset, zu dem das Ziel gehört, `undefined` bei Figuren und solange es nicht gebaut ist */
const ownerOf = ({ room, nodes }: Ctx, { asset, node }: DissolveDef): string | undefined => asset ?? (node === undefined ? undefined : room.assets.find((a) => nodes.get(a.id)?.includes(node))?.id);

/** Eintrag, dessen Knoten im Modell über oder unter diesem liegt. Meldet ihn. */
function checkNested(ctx: Ctx, key: string, d: DissolveDef, seen: ReadonlyMap<string, string>) {
  if (d.node === undefined) return;
  const [other] = family(ctx.models.tree?.(ownerOf(ctx, d) ?? "")?.nodes ?? [], d.node).flatMap(({ name }) => seen.get(name ?? "") ?? []);
  if (other) ctx.add("dissolve.twice", key, `${key}.node`, `„${d.node}“ und das Ziel von „${other}“ liegen im Modell ineinander. Lös nur den oberen Knoten auf oder nimm zwei, die nebeneinander liegen`);
}

/** Dasselbe Ziel, ein Teil eines Modells, das sich als Ganzes auflöst, oder ein Knoten unter einem anderen Ziel */
function checkTwice(ctx: Ctx, key: string, d: DissolveDef, name: string, seen: Map<string, string>) {
  const own = d.actor ? `actor:${d.actor}` : d.node ?? `asset:${d.asset}`, whole = d.node && `asset:${ownerOf(ctx, d)}`;
  const part = d.asset && Object.entries(ctx.room.dissolves).find(([other, o]) => other !== name && o.node && seen.get(o.node) === other && ownerOf(ctx, o) === d.asset)?.[0];
  const other = seen.get(own) ?? (whole && seen.get(whole)) ?? part;
  if (other) { ctx.add("dissolve.twice", key, key, `löst dasselbe auf wie „${other}“. Je Ziel gibt es einen Eintrag, Stufen gehen über „share“`); return; }
  checkNested(ctx, key, d, seen);
  seen.set(own, name);
}

function checkActor(ctx: Ctx, key: string, name: string, d: DissolveDef, actor: string) {
  const { def, add } = ctx, cast = [...new Set((def.characters ?? []).map((p) => p.character))];
  if (actor !== PLAYER && !cast.includes(actor)) { add("dissolve.target-missing", key, `${key}.actor`, `„${actor}“ steht nicht unter „characters“ in room.json. ${suggest(actor, [...cast, PLAYER])}`); return; }
  checkJoints(ctx, key, d.from, actor);
  if (d.leaves !== undefined) checkLeaves(ctx, key, d.leaves, actor);
  if (actor !== PLAYER) checkStays(ctx, key, name, actor);
}

function checkJoints({ nodes, models, add }: Ctx, key: string, from: DissolveDef["from"], actor: string) {
  const joints = nodes.get(actor === PLAYER ? models.player ?? "" : actor);
  if (joints && typeof from !== "string") from.forEach((j, i) => { if (!joints.includes(j)) add("dissolve.origin-missing", key, `${key}.from[${i}]`, `Das Gelenk „${j}“ hat die Figur nicht. ${suggest(j, joints)}`); });
}

/** Eine Figur kann mehrere Plätze haben, der des Zerfalls ist darunter. Die Spielfigur steht, wo sie gerade ist. */
function checkLeaves({ room, def, add }: Ctx, key: string, leaves: string, actor: string) {
  const asset = room.assets.find((a) => a.id === leaves), [x, y] = asset?.at ?? [0, 0];
  if (!asset) { add("dissolve.leaves-missing", key, `${key}.leaves`, `„${leaves}“ steht nicht unter „assets“. ${suggest(leaves, room.assets.map((a) => a.id))}`); return; }
  const spots = (def.characters ?? []).filter((p) => p.character === actor), away = Math.min(...spots.map((p) => Math.hypot(p.x - x, p.y - y) * METERS_PER_UNIT));
  if (spots.length && away > BESIDE) add("dissolve.leaves-missing", key, `${key}.leaves`, `„${leaves}“ steht ${Math.round(away * 100)} cm neben der Figur, erwartet höchstens ${BESIDE * 100} cm`);
}

/** Kann `seen` gelten, während `when` gilt? Alle anderen Flags sind offen. `undefined`: zu groß zum Durchprobieren */
export function together(when: Condition, seen: Condition): boolean | undefined {
  const names = [...new Set([...atoms(when), ...atoms(seen)])];
  if (names.length > MOST) return undefined;
  return Array.from({ length: 2 ** names.length }, (_, bits) => {
    const on = names.filter((_n, i) => bits & (1 << i)), pick = (kind: string) => on.filter((n) => n.startsWith(kind)).map((n) => n.slice(2));
    const state = { flags: new Set(pick("f:")), inventory: new Map(pick("i:").map((i) => [i, 1])) };
    return evalCondition(when, state) && evalCondition(seen, state);
  }).some(Boolean);
}

/** Wer ganz weg ist, darf mit demselben Flag keinen Platz im Raum mehr haben: Sonst stünde er danach wieder da. */
function checkStays({ room, def, add }: Ctx, key: string, name: string, actor: string) {
  const gone = Object.values(room.signals).filter((s) => s.drives.some((d) => d.do === "dissolve" && d.dissolve === name && (d.share ?? 1) === 1));
  (def.characters ?? []).forEach((p, i) => {
    if (p.character !== actor) return;
    const still = gone.map((s) => (p.visibleIf === undefined ? true : together(s.when, p.visibleIf))).filter((v) => v !== false);
    if (!still.length) return;
    add("dissolve.still-there", key, `${key}.actor`, `„${actor}“ hat in room.json unter characters[${i}] einen Platz, der nach dem Auflösen noch gelten kann. ${still.includes(undefined) ? `Die Bedingungen nennen mehr als ${MOST} Flags, so viele probiert die Prüfung nicht durch` : "Nimm die Bedingung des Signals dort in „visibleIf“ mit „not“ auf"}`);
  });
}

function checkModel(ctx: Ctx, key: string, d: DissolveDef) {
  const { room, built, pending, add } = ctx, assets = room.assets.map((a) => a.id);
  /** Solange Assets fehlen, kann der Knoten noch kommen (wie in effectChecks.ts). */
  const known = (code: string, path: string, node: string) => { if (built.length && !built.includes(node)) add(code, key, path, `Knoten „${node}“ ist in keinem gebauten Asset. ${suggest(node, built.filter((n) => n.split(":")[0] === node.split(":")[0]))}`, pending ? "open" : "error"); };
  if (d.asset !== undefined && !assets.includes(d.asset)) { add("dissolve.target-missing", key, `${key}.asset`, `„${d.asset}“ steht nicht unter „assets“. ${suggest(d.asset, assets)}`); return; }
  if (d.node !== undefined) known("dissolve.target-missing", `${key}.node`, d.node);
  if (typeof d.from !== "string") d.from.forEach((node, i) => known("dissolve.origin-missing", `${key}.from[${i}]`, node));
  checkConflict(ctx, key, d);
}

/** Knoten des Ziels: er selbst, alle darunter und alle darüber. Ohne `node` das ganze Modell. */
function family(all: readonly GlbNode[], node: string | undefined): GlbNode[] {
  if (node === undefined) return [...all];
  const start = all.findIndex((n) => n.name === node), found = new Set<number>(), down = (i: number) => { if (i < 0 || found.has(i)) return; found.add(i); all[i]?.children?.forEach(down); };
  down(start);
  for (let i = start; i >= 0;) { found.add(i); const child = i; i = all.findIndex((n) => n.children?.includes(child)); }
  return [...found].flatMap((i) => all[i] ?? []);
}

/** Blendet etwas davon aus, sobald es vor der Spielfigur steht (features/director/fade.ts)? */
const fades = (room: Room3D, owner: string, own: readonly GlbNode[]) => room.assets.some((a) => a.id === owner && a.fade) || own.some((n) => n.extras?.fade);

/** Ausblenden und Kulissen setzen dieselbe Maske oder Sichtbarkeit wie das Auflösen. */
function checkConflict(ctx: Ctx, key: string, d: DissolveDef) {
  const { room, models, nodes, add } = ctx, owner = ownerOf(ctx, d) ?? "", own = family(models.tree?.(owner)?.nodes ?? [], d.node);
  const names = [...own.map((n) => n.name), ...(d.node === undefined ? nodes.get(owner) ?? [] : [d.node])];
  if (fades(room, owner, own)) add("dissolve.conflict", key, key, "das Ziel blendet schon aus, wenn es vor der Spielfigur steht („fade“). Beides zugleich geht nicht");
  for (const [cover, list] of Object.entries(room.covers)) if (list.some((n) => names.includes(n))) add("dissolve.conflict", key, key, `das Ziel steht unter „covers.${cover}“. Beides schaltet, ob es zu sehen ist`);
}
