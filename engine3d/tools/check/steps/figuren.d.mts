declare const step: { name: string; order: number; run(context: { root: string }): Promise<{ errors: string[]; warnings: string[]; info: string }> };
export default step;
