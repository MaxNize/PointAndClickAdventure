/**
 * Darf die Seite klingen, ohne dass jemand klickt? Nach dem Neuladen erlaubt das mancher Browser, weil man auf der Seite davor schon
 * geklickt hat. Nur dann beginnt ein bestätigtes neues Spiel von selbst, sonst liefe die Eröffnung stumm.
 */
export async function soundAllowed(waitMs = 500, Audio: typeof AudioContext | undefined = globalThis.AudioContext): Promise<boolean> {
  try {
    if (!Audio) return false;
    const audio = new Audio();
    // Ohne Erlaubnis bleibt das Versprechen aus `resume` offen.
    await Promise.race([audio.resume(), new Promise((go) => setTimeout(go, waitMs))]);
    const allowed = audio.state === "running";
    void audio.close();
    return allowed;
  } catch { return false; }
}
