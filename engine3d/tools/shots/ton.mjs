// Ton zu einer Aufnahme, die Bild für Bild läuft: Das Spiel bekommt statt des Lautsprechers einen Rechner für Klang
// (OfflineAudioContext) und läuft mit ihm im Gleichschritt. So steht in der Datei genau das, was im Spiel zu hören ist.
import fs from "node:fs";

const RATE = 48000;
/** Vor dem Laden der Seite aufrufen. `seconds`: längste Aufnahme */
export const catchSound = (page, seconds) => page.addInitScript(([rate, length]) => {
  const { resume, suspend } = OfflineAudioContext.prototype;
  window.AudioContext = class extends OfflineAudioContext {
    constructor() { super(2, rate * length, rate); window.__ton = this; }
    resume() { return Promise.resolve(); }
    suspend() { return Promise.resolve(); }
    close() { return Promise.resolve(); }
  };
  let started = false;
  /** Rechnet bis `sec` weiter und hält dort an. */
  window.__tonBis = async (sec) => {
    const ctx = window.__ton;
    if (!ctx || sec >= length - 1) return;
    const there = suspend.call(ctx, sec);
    if (started) void resume.call(ctx); else { started = true; window.__fertig = ctx.startRendering(); }
    await there;
  };
  window.__tonDatei = async (sec) => {
    void resume.call(window.__ton);
    const audio = await window.__fertig, n = Math.round(sec * rate), out = new Int16Array(n * 2);
    for (const c of [0, 1]) { const from = audio.getChannelData(c); for (let i = 0; i < n; i++) out[i * 2 + c] = Math.round(Math.max(-1, Math.min(1, from[i])) * 32767); }
    const bytes = new Uint8Array(out.buffer);
    let text = "";
    for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768));
    return btoa(text);
  };
}, [RATE, seconds]);

/** Schreibt die ersten `seconds` Sekunden als WAV. */
export const saveSound = async (page, file, seconds) => writeWav(file, Buffer.from(await page.evaluate((s) => window.__tonDatei(s), seconds), "base64"));

/** @param {Buffer} data zwei Kanäle im Wechsel, 16 Bit, 48 kHz */
export function writeWav(file, data) {
  const head = Buffer.alloc(44);
  head.write("RIFF", 0); head.writeUInt32LE(36 + data.length, 4); head.write("WAVEfmt ", 8); head.writeUInt32LE(16, 16); head.writeUInt16LE(1, 20); head.writeUInt16LE(2, 22);
  head.writeUInt32LE(RATE, 24); head.writeUInt32LE(RATE * 4, 28); head.writeUInt16LE(4, 32); head.writeUInt16LE(16, 34); head.write("data", 36); head.writeUInt32LE(data.length, 40);
  fs.writeFileSync(file, Buffer.concat([head, data]));
}
