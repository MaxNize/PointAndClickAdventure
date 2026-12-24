import type { Plugin } from "vite";
export function listBuilt(dir: string): string[];
export function listLights(dir: string): Record<string, string[]>;
export function builtAssets(dir: string): Plugin;
