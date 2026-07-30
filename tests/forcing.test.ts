import { describe, expect, it } from "vitest";
import { OrbitingForcingProgram } from "../src/forcing/orbiting";

describe("OrbitingForcingProgram", () => {
  it("is deterministic after reset and returns bounded sources", () => {
    const forcing = new OrbitingForcingProgram({ sourceCount: 3 });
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

    expect(first).toEqual(second);
    expect(first).toHaveLength(3);
    for (const impulse of first) {
      expect(impulse.point[0]).toBeGreaterThan(0);
      expect(impulse.point[0]).toBeLessThan(1);
      expect(impulse.point[1]).toBeGreaterThan(0);
      expect(impulse.point[1]).toBeLessThan(1);
    }
  });

  it("reduces autonomous force for reduced motion", () => {
    const forcing = new OrbitingForcingProgram({ sourceCount: 1 });
    const base = {
      elapsed: 1,
      deltaTime: 1 / 60,
      simulationSize: { width: 256, height: 144 },
    };
    const normal = forcing.update({ ...base, reducedMotion: false })[0];
    const reduced = forcing.update({ ...base, reducedMotion: true })[0];
    expect(reduced?.velocity[0]).toBeCloseTo((normal?.velocity[0] ?? 0) * 0.22);
  });
});
