import { describe, expect, it } from "vitest";
import { WindTunnelForcingProgram } from "../src/forcing/wind-tunnel";

describe("WindTunnelForcingProgram", () => {
  it("creates fixed white dye tracers without adding velocity", () => {
    const forcing = new WindTunnelForcingProgram({ jetCount: 3 });
    const frame = {
      elapsed: 4.25,
      deltaTime: 1 / 60,
      simulationSize: { width: 512, height: 288 },
      reducedMotion: false,
    };
    forcing.reset(42);
    const first = forcing.update(frame);
    forcing.reset(42);
    const second = forcing.update(frame);
    const later = forcing.update({ ...frame, elapsed: frame.elapsed + 10 });

    expect(first).toEqual(second);
    expect(second).toEqual(later);
    expect(first).toHaveLength(3);
    for (const jet of first) {
      expect(jet.point[0]).toBe(0.985);
      expect(jet.velocity).toEqual([0, 0]);
      expect(jet.color).toEqual([0.92, 0.92, 0.92]);
      expect(jet.dyeAmount).toBeGreaterThan(0);
    }
  });

  it("reduces autonomous dye for reduced motion", () => {
    const forcing = new WindTunnelForcingProgram({ jetCount: 1 });
    const base = {
      elapsed: 1,
      deltaTime: 1 / 60,
      simulationSize: { width: 256, height: 144 },
    };
    const normal = forcing.update({ ...base, reducedMotion: false })[0];
    const reduced = forcing.update({ ...base, reducedMotion: true })[0];
    expect(reduced?.dyeAmount).toBeCloseTo((normal?.dyeAmount ?? 0) * 0.22);
  });

  it("exposes smoke width as a spacing ratio", () => {
    const frame = {
      elapsed: 0,
      deltaTime: 1 / 60,
      simulationSize: { width: 512, height: 400 },
      reducedMotion: false,
    };
    const narrow = new WindTunnelForcingProgram({
      jetCount: 3,
      openingHeight: 0.5,
      radiusCells: 1,
      radiusSpacingRatio: 0.1,
    }).update(frame)[0];
    const wide = new WindTunnelForcingProgram({
      jetCount: 3,
      openingHeight: 0.5,
      radiusCells: 1,
      radiusSpacingRatio: 0.3,
    }).update(frame)[0];

    expect(narrow?.radius).toBe(10);
    expect(wide?.radius).toBe(30);
  });
});
