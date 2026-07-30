import { describe, expect, it } from "vitest";
import { hitTestMask } from "../src/typography/mask";

describe("hitTestMask", () => {
  const mask = {
    width: 4,
    height: 2,
    data: new Uint8Array([0, 255, 0, 0, 0, 0, 255, 0]),
  };

  it("samples normalized mask coordinates", () => {
    expect(hitTestMask(mask, 0.3, 0.2)).toBe(true);
    expect(hitTestMask(mask, 0.7, 0.8)).toBe(true);
    expect(hitTestMask(mask, 0.05, 0.2)).toBe(false);
  });

  it("rejects positions outside the viewport", () => {
    expect(hitTestMask(mask, -0.1, 0.2)).toBe(false);
    expect(hitTestMask(mask, 0.5, 1.1)).toBe(false);
  });
});
