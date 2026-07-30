import { describe, expect, it } from "vitest";
import { chooseSimulationSize } from "../src/fluid/types";

describe("chooseSimulationSize", () => {
  it("preserves a landscape aspect ratio within grid alignment", () => {
    const size = chooseSimulationSize(1920, 1080);
    expect(size.width).toBe(640);
    expect(size.height % 8).toBe(0);
    expect(size.width / size.height).toBeCloseTo(16 / 9, 1);
  });

  it("uses a smaller grid for compact screens", () => {
    const size = chooseSimulationSize(390, 844);
    expect(size.height).toBe(256);
    expect(size.width).toBeLessThan(size.height);
  });
});
