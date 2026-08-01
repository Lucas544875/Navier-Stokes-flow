import { describe, expect, it } from "vitest";
import { WgslReflect } from "wgsl_reflect/wgsl_reflect.module.js";
import advect from "../src/fluid/shaders/advect.wgsl?raw";
import boundary from "../src/fluid/shaders/boundary.wgsl?raw";
import clearPressure from "../src/fluid/shaders/clear-pressure.wgsl?raw";
import copy from "../src/fluid/shaders/copy.wgsl?raw";
import curl from "../src/fluid/shaders/curl.wgsl?raw";
import diffuse from "../src/fluid/shaders/diffuse.wgsl?raw";
import divergence from "../src/fluid/shaders/divergence.wgsl?raw";
import gradient from "../src/fluid/shaders/gradient.wgsl?raw";
import impulse from "../src/fluid/shaders/impulse.wgsl?raw";
import pressure from "../src/fluid/shaders/pressure.wgsl?raw";
import render from "../src/fluid/shaders/render.wgsl?raw";
import vorticity from "../src/fluid/shaders/vorticity.wgsl?raw";

const computeShaders = {
  advect,
  boundary,
  clearPressure,
  copy,
  curl,
  diffuse,
  divergence,
  gradient,
  impulse,
  pressure,
  vorticity,
};
const allShaders = { ...computeShaders, render };

describe("WGSL shader harness", () => {
  for (const [name, source] of Object.entries(computeShaders)) {
    it(`parses the ${name} compute shader`, () => {
      const reflection = new WgslReflect(source);
      expect(reflection.entry.compute.map((entry) => entry.name)).toContain(
        "main",
      );
    });
  }

  it("parses both presentation entry points", () => {
    const reflection = new WgslReflect(render);
    expect(reflection.entry.vertex.map((entry) => entry.name)).toContain(
      "vertexMain",
    );
    expect(reflection.entry.fragment.map((entry) => entry.name)).toContain(
      "fragmentMain",
    );
  });

  it("does not use compound assignment on vector components", () => {
    const componentCompoundAssignment =
      /\.[A-Za-z_][A-Za-z0-9_]*\s*[-+*/%]=/;
    for (const source of Object.values(allShaders)) {
      expect(source).not.toMatch(componentCompoundAssignment);
    }
  });

  it("keeps the wind-tunnel sides open and the top and bottom solid", () => {
    expect(boundary).toContain(
      "let isOuterWall = coordinate.y == 0 || coordinate.y == maximum.y;",
    );
    expect(boundary).not.toContain("coordinate.x == 0");
    expect(boundary).toContain("if (coordinate.x == maximum.x)");
    expect(boundary).toContain(
      "-max(0.0, sim.inletSpeed) * sim.resolution.y",
    );

    const horizontalBoundaryShaders = [
      boundary,
      diffuse,
      divergence,
      gradient,
      pressure,
    ];
    const openSideCondition =
      /coordinate\.x < 0\s*\|\|\s*coordinate\.x > maximum\.x\)\s*\{\s*return false;/;
    for (const source of horizontalBoundaryShaders) {
      expect(source).toMatch(openSideCondition);
    }
  });
});
