// Mischpult ohne Tonausgang: Welche Regler gehen bei einem Schnitt auf null, und wie schnell?
import assert from "node:assert/strict";
import test from "node:test";
import { CUT_SEC } from "./hearing.ts";
import { createMixer } from "./mixer.ts";

/** Nimmt nur auf, wohin die Regler wollen */
function fakeAudio() {
  const goals: { value: number; tau: number }[] = [];
  const param = () => ({ value: 0, cancelScheduledValues() {}, setTargetAtTime(value: number, _at: number, tau: number) { goals.push({ value, tau }); } });
  const node = () => ({ gain: param(), frequency: param(), connect: <T>(to: T) => to });
  return { goals, ctx: { currentTime: 0, destination: {}, createGain: node, createBiquadFilter: node, createWaveShaper: node } as unknown as BaseAudioContext };
}

test("FA-E-36: Ein Schnitt nimmt auch den Nachhall des alten Raums mit, durch die Tür klingt er aus", () => {
  const { goals, ctx } = fakeAudio(), mixer = createMixer(ctx);
  /** Regler, die jetzt auf null gehen: Raum, Weg in den Nachhall, Nachhall selbst */
  const silent = (hearing: "off" | "shut", seconds?: number) => { mixer.setHearing("saal", "open", 0); goals.length = 0; mixer.setHearing("saal", hearing, seconds); return goals.filter((g) => g.value === 0); };
  const cut = silent("off", CUT_SEC);
  assert.equal(cut.length, 3);
  assert.ok(cut.every((g) => g.tau <= 0.01), "bricht ab");
  assert.equal(silent("shut").length, 1, "nur der Weg hinein");
});
