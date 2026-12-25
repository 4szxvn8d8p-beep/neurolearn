import { describe, expect, it } from "vitest";
import { classifyLoadError, isEngineLost, loadStage } from "@/lib/webllm/host";
import { BROWSER_MODEL_F16, BROWSER_MODEL_F32, pickBrowserModel } from "@/lib/webllm/model";

describe("browser model", () => {
  it("uses the f32 build when the GPU has no 16-bit shaders", () => {
    expect(pickBrowserModel(true)).toBe(BROWSER_MODEL_F16);
    expect(pickBrowserModel(false)).toBe(BROWSER_MODEL_F32);
  });
  it("names the likely cause of a load failure", () => {
    expect(classifyLoadError("QuotaExceededError: Quota exceeded.")).toBe("storage");
    expect(classifyLoadError("TypeError: Failed to fetch")).toBe("network");
    expect(classifyLoadError("ShaderF16SupportError: This model requires feature shader-f16")).toBe("gpu");
    expect(classifyLoadError("Error: Device was lost")).toBe("gpu");
    expect(classifyLoadError("Error: something else")).toBe("other");
  });
});

describe("loading and running the browser model", () => {
  it("names the loading step", () => {
    expect(loadStage("Fetching param cache[3/30]: 120MB fetched. 12% completed")).toBe("download");
    expect(loadStage("Loading model from cache[3/30]: 120MB loaded.")).toBe("cache");
    expect(loadStage("Loading GPU shader modules[4/60]")).toBe("gpu");
    expect(loadStage("Start to …")).toBeNull();
  });
  it("tells a lost engine from an unusable reply", () => {
    expect(isEngineLost("DeviceLostError: The WebGPU device was lost while loading the model.")).toBe(true);
    expect(isEngineLost("ModelNotLoadedError: Model not loaded before trying to complete")).toBe(true);
    expect(isEngineLost("SyntaxError: Unexpected token")).toBe(false);
  });
});
