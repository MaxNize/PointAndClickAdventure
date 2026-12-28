// Alle gebauten Effekte.
import type { Emitter } from "../../world/schema.ts";
import { breath } from "./breath.ts";
import { drip } from "./drip.ts";
import { dust } from "./dust.ts";
import { embers } from "./embers.ts";
import { firework } from "./firework.ts";
import { candle } from "./candle.ts";
import { heat } from "./heat.ts";
import { flame } from "./flame.ts";
import { snow } from "./snow.ts";
import { sparks } from "./sparks.ts";
import { squeak } from "./squeak.ts";
import { steam } from "./steam.ts";
import type { EffectFactory } from "./types.ts";
import { water } from "./water.ts";

export const EFFECTS: Partial<Record<Emitter["effect"], EffectFactory>> = { sparks, steam, embers, flame, candle, dust, squeak, water, drip, firework, heat, breath, snow };
