declare const step: { name: string; order: number; run(ctx: { root: string }): Promise<{ errors: string[]; info: string }> };
export default step;
