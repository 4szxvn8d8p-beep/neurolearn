export const BROWSER_MODEL_F16 = "Qwen2.5-1.5B-Instruct-q4f16_1-MLC";
export const BROWSER_MODEL_F32 = "Qwen2.5-1.5B-Instruct-q4f32_1-MLC";
export const BROWSER_MODELS = [BROWSER_MODEL_F16, BROWSER_MODEL_F32] as const;
export type BrowserModelId = (typeof BROWSER_MODELS)[number];
export const BROWSER_MODEL = BROWSER_MODEL_F16;
export const BROWSER_MODEL_SIZE_GB: Record<BrowserModelId, number> = { [BROWSER_MODEL_F16]: 1.6, [BROWSER_MODEL_F32]: 1.9 };

export function pickBrowserModel(hasShaderF16: boolean): BrowserModelId {
  return hasShaderF16 ? BROWSER_MODEL_F16 : BROWSER_MODEL_F32;
}
