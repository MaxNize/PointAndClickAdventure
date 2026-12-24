// Zählt, was die Grafik neu übersetzt, mit WebGPU und mit WebGL2. Anders als Zeiten hängt die Zahl nicht von der Last des Rechners ab.

/** Setzt `window.__programs` auf 0 und zählt ab jetzt mit. `when`: Ausdruck im Browser, gezählt wird nur, solange er gilt. */
export const countPrograms = (page, when = "true") => page.evaluate((test) => {
  const counts = new Function(`return ${test}`);
  window.__programs = 0;
  const watch = (type, names) => {
    for (const make of names) {
      const original = type?.prototype[make];
      if (original) type.prototype[make] = function (...args) { if (counts()) window.__programs++; return original.apply(this, args); };
    }
  };
  watch(globalThis.GPUDevice, ["createShaderModule", "createRenderPipeline", "createRenderPipelineAsync"]);
  watch(globalThis.WebGL2RenderingContext, ["linkProgram"]);
}, when);
