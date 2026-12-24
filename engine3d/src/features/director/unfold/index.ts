// Auffaltung: Aus der Zeichnung des Originals wird die Rotunde. Ersetzt den Übergang des Titels (titleGate.openWith) und
// gehört zur Demo (src/demo). Sie braucht vom Spiel nur die fertig geladene Rotunde, die Kamera und das Kamerapult. Beschreibung: docs/kamera.md.
import type { Vector3 } from "three/webgpu";
import { PLAYER } from "@engine/core/runtime/runtime.ts";
import { PLAYERS } from "../../../demo/variants.ts";
import { titleGate } from "../../../ui/title/gate.ts";
import type { WorldContext } from "../../../world/context.ts";
import { METERS_PER_UNIT } from "../../../world/roomFrame.ts";
import type { Opening } from "../../../world/gameExtras.ts";
import type { CameraGoal } from "../../../world/viewCamera.ts";
import { readFigureFiles } from "../../../world/worldFiles.ts";
import type { Claim, Desk } from "../desk.ts";
import { loadDrawing } from "./drawing.ts";
import { loadCutout } from "./people.ts";
import { createTheatre, type Theatre } from "./theatre.ts";
import { ALIVE, END, lookAt, poseAt, type V3 } from "./timeline.ts";

/** Blenden (s): nach dem Überspringen, und statt der Auffaltung bei „Bewegung verringern“ */
const SKIP_SEC = 0.35, CALM_SEC = 0.9, CALM_HOLD_MS = 900;
const MODIFIERS = new Set(["Shift", "Control", "Alt", "AltGraph", "Meta", "CapsLock", "NumLock"]);
/** Wärmt die Oberfläche noch vor (ui/warmUp.ts), etwa auf einem langsamen Rechner, bleibt der Titel so lange stehen, höchstens diese Zeit (ms). Sonst hielte das die Auffaltung über eine Sekunde an. */
const WARM_MS = 5000;
const warmed = async () => { for (const start = performance.now(); document.documentElement.dataset.warmSurface === undefined && performance.now() - start < WARM_MS;) await nextFrame(); };
const nextFrame = () => new Promise(requestAnimationFrame);

/** `home`: Bild der Folgekamera, mit dem das Spiel beginnt */
export function createUnfold(ctx: WorldContext, desk: Desk, home: () => CameraGoal): Opening {
  const { frame, world, def, id: room } = ctx.stage.active, { runtime } = ctx.host, { state } = runtime;
  // Wer beim Eintreten in der Rotunde steht: die Figuren des Raums und jede, die man auf dem Titel noch wählen kann
  const specs = readFigureFiles() as Record<string, { height: number } | undefined>;
  const cast = [...PLAYERS.map((id) => ({ key: PLAYER as string, id: id as string, facing: state.player.facing, playable: true })), ...(def.characters ?? []).map((c) => ({ key: `figur-${c.character}`, id: c.character, facing: c.facing, playable: false }))]
    .flatMap((c) => { const root = ctx.actor(c.key, room)?.root, spec = specs[c.id]; return root?.visible && spec ? [{ ...c, root, height: spec.height }] : []; });
  /** Echte Figuren bleiben unsichtbar, solange ihr Ausschnitt sie vertritt. */
  const reveal = (visible: boolean) => { for (const c of cast) c.root.visible = visible; };
  let show: { theatre: Theatre; claim: Claim; t: number; playing: boolean; done(): void } | undefined;

  const at = ([x, y, z]: V3) => frame.toWorld([x / METERS_PER_UNIT, z / METERS_PER_UNIT], y);
  const local = (p: Vector3): V3 => { const [x, y] = frame.toPlan(p); return [x * METERS_PER_UNIT, p.y - world.frame.position[1], y * METERS_PER_UNIT]; };
  const goal = (): CameraGoal => {
    const end = home(), look = lookAt(show!.t, { position: local(end.position), target: local(end.target), fov: end.fov });
    return { position: at(look.position), target: at(look.target), fov: look.fov };
  };

  // Noch beim Laden, samt einem ersten Bild, das niemand sieht: Grafik, Programme und Bilder halten eine gute Sekunde an, und die läge sonst zwischen dem Klick und der Auffaltung.
  const prepared = Promise.all([loadDrawing(), Promise.all(cast.map((c) => loadCutout(c.id, c.facing)))] as const).then(async ([sheets, cutouts]) => {
    await nextFrame();
    const theatre = createTheatre(sheets, world.frame, cutouts.map((c, i) => ({ ...c, at: local(cast[i]!.root.position), height: cast[i]!.height, playable: cast[i]!.playable })));
    theatre.render(poseAt(0), 0, ctx.camera, ctx.renderer.domElement.width);
    return theatre;
  });
  prepared.catch(() => {}); // gemeldet wird beim Eintreten
  let entered = false;

  const release = titleGate.openWith(async (title) => {
    entered = true;
    await warmed();
    const theatre = await prepared, claim = desk.claim("auffaltung", 30, { still: true }), end = Promise.withResolvers<void>();
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let skipped = false;
    theatre.cast(runtime.content.game!.player);
    const skip = () => { skipped = true; end.resolve(); };
    const onKey = (e: KeyboardEvent) => { if (e.repeat || MODIFIERS.has(e.key)) return; e.preventDefault(); e.stopImmediatePropagation(); skip(); };
    show = { theatre, claim, t: 0, playing: false, done: () => end.resolve() };
    claim.cut(goal);
    document.body.append(theatre.canvas);
    try {
      // Unter dem noch stehenden Titel: die Rotunde und das Papier aus dem ersten Blickpunkt zeichnen.
      for (let i = 0; i < 3; i++) await nextFrame();
      title.clear();
      theatre.canvas.addEventListener("pointerdown", skip);
      addEventListener("keydown", onKey, true);
      if (calm) await Promise.race([end.promise, new Promise((r) => setTimeout(r, CALM_HOLD_MS))]);
      else { show.playing = true; await end.promise; }
      if (calm || skipped) {
        // Das letzte Bild bleibt als Standbild liegen, dahinter steht schon die Standardansicht.
        show = undefined;
        reveal(true);
        claim.release(0);
        await nextFrame();
        await nextFrame();
        await theatre.fade(calm ? CALM_SEC : SKIP_SEC);
      }
    } finally {
      removeEventListener("keydown", onKey, true);
      show = undefined;
      reveal(true);
      claim.release(0);
      theatre.dispose();
      ctx.events.emit("introDone", {});
    }
  });

  return {
    keepsUi: true,
    /** Die übrigen Räume wärmen hinter dem Papier weiter vor. */
    moving: false,
    /** Vor dem Kamerapult: Zeit weiterdrehen */
    update(dt: number) { if (show?.playing) { show.t += dt; reveal(show.t >= ALIVE); if (show.t >= END) show.done(); } },
    /** Nach dem Kamerapult: dieselbe Kamera für das Papier */
    draw() { show?.theatre.render(poseAt(show.t), show.t, ctx.camera, ctx.renderer.domElement.width); },
    /** Auch mitten in der Auffaltung, wenn sie abgebrochen ist: `done` räumt oben Papier, Tasten und Figuren auf. */
    dispose() { release(); if (!entered) prepared.then((t) => t.dispose(), () => {}); show?.done(); },
  };
}
