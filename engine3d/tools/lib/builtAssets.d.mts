import type { Plugin } from "vite";
export function listBuilt(dir: string, sources?: string): string[];
export function listLights(dir: string): Record<string, string[]>;
export type Built = { models: readonly string[]; lights: Readonly<Record<string, readonly string[]>> };
export function listModule(list: () => Built): Plugin;
export function builtAssets(dir: string): Plugin;
