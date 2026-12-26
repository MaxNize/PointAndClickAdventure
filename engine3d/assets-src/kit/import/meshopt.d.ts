// @types/three kennt den Vereinfacher nicht. Beschrieben ist nur, was reduce.ts benutzt.
declare module "three/addons/libs/meshopt_simplifier.module.js" {
  export const MeshoptSimplifier: {
    ready: Promise<void>;
    simplifyWithAttributes(index: Uint32Array, positions: Float32Array, positionStride: number, attributes: Float32Array, attributeStride: number, weights: number[], lock: Uint8Array | null, targetCount: number, targetError: number, flags?: ("LockBorder" | "Sparse" | "ErrorAbsolute" | "Prune" | "Regularize" | "Permissive" | "RegularizeLight")[]): [index: Uint32Array, error: number];
  };
}
