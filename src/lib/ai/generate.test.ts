import { describe, expect, it, vi } from "vitest";
import { firstAvailable } from "./generate";

describe("firstAvailable", () => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  it("moves to the next model when quota runs out or a model is busy", async () => {
    const run = vi.fn(async (m: string) => {
      if (m === "a") throw new Error("You exceeded your current quota");
      if (m === "b") throw new Error("This model is currently experiencing high demand");
      return m;
    });
    expect(await firstAvailable(["a", "b", "c"], run)).toBe("c");
  });
  it("moves on when a model does not answer in time", async () => {
    const run = async (m: string) => {
      if (m === "slow") await new Promise((_, reject) => AbortSignal.timeout(5).addEventListener("abort", (e) => reject((e.target as AbortSignal).reason)));
      return m;
    };
    expect(await firstAvailable(["slow", "b"], run)).toBe("b");
  });
  it("does not hide other errors", async () => {
    const run = vi.fn(async () => { throw new Error("API key not valid"); });
    await expect(firstAvailable(["a", "b"], run)).rejects.toThrow("API key not valid");
    expect(run).toHaveBeenCalledTimes(1);
  });
  it("reports the last error when every model is unavailable", async () => {
    await expect(firstAvailable(["a"], async () => { throw new Error("quota"); })).rejects.toThrow("quota");
  });
});
