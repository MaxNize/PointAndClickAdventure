// Merkt sich Fehler beim Bauen von Programmen. Bei WebGPU kommen sie verspätet und nur als Meldung in der Konsole, three
// lässt die Fläche dann einfach weg. Greift in `GPUDevice` ein, nur solange beobachtet wird. WebGL2 meldet weiter nur in
// der Konsole, dort fallen bloß Ausnahmen auf.
import type { WebGPURenderer } from "three/webgpu";

export function watchPrograms(renderer: WebGPURenderer): { /** Fehler seit Beginn */ stop(): Promise<string[]> } {
  const device = (renderer.backend as { device?: GPUDevice } | undefined)?.device;
  if (!device) return { stop: async () => [] };
  const open: Promise<GPUError | null>[] = [], make = device.createRenderPipeline;
  device.pushErrorScope("validation");
  device.createRenderPipeline = (descriptor) => {
    device.pushErrorScope("validation");
    const made = make.call(device, descriptor);
    open.push(device.popErrorScope());
    return made;
  };
  return {
    async stop() {
      // Löschen statt zurückschreiben: Die Methode gehört dem Prototyp, dort zählt der Klicktest mit.
      Reflect.deleteProperty(device, "createRenderPipeline");
      open.push(device.popErrorScope());
      return (await Promise.all(open)).flatMap((e) => (e ? [e.message] : []));
    },
  };
}
