/**
 * Browser models (WebLLM ids). The f16 build is smaller and faster but needs the
 * WebGPU feature "shader-f16", which many GPUs/browsers lack; then the f32 build runs.
 */
export const BROWSER_MODEL_F16 = "Qwen2.5-1.5B-Instruct-q4f16_1-MLC";
export const BROWSER_MODEL_F32 = "Qwen2.5-1.5B-Instruct-q4f32_1-MLC";
export const BROWSER_MODELS = [BROWSER_MODEL_F16, BROWSER_MODEL_F32] as const;
export type BrowserModelId = (typeof BROWSER_MODELS)[number];
/** Shown before anything is known about the device. */
export const BROWSER_MODEL = BROWSER_MODEL_F16;
/** Shown before the first download (rounded size of weights + runtime). */
export const BROWSER_MODEL_SIZE_GB: Record<BrowserModelId, number> = { [BROWSER_MODEL_F16]: 1.6, [BROWSER_MODEL_F32]: 1.9 };

export function pickBrowserModel(hasShaderF16: boolean): BrowserModelId {
  return hasShaderF16 ? BROWSER_MODEL_F16 : BROWSER_MODEL_F32;
}
