import { describe, expect, it } from "vitest";
import {
  buildSignedDistanceField,
  hitTestGlyphMask,
  hitTestMask,
} from "../src/typography/mask";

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

  it("returns the glyph id encoded at a solid cell", () => {
    const glyphMask = {
      ...mask,
      glyphIds: new Int16Array([-1, 4, -1, -1, -1, -1, 7, -1]),
    };
    expect(hitTestGlyphMask(glyphMask, 0.3, 0.2)).toBe(4);
    expect(hitTestGlyphMask(glyphMask, 0.7, 0.8)).toBe(7);
    expect(hitTestGlyphMask(glyphMask, 0.05, 0.2)).toBeNull();
  });
});

describe("buildSignedDistanceField", () => {
  it("encodes solid cells above and fluid cells below the midpoint", () => {
    const binary = new Uint8Array([
      0, 0, 0, 0, 0,
      0, 0, 0, 0, 0,
      0, 0, 255, 0, 0,
      0, 0, 0, 0, 0,
      0, 0, 0, 0, 0,
    ]);
    const field = buildSignedDistanceField(binary, 5, 5, 4);

    expect(field[2 * 5 + 2]).toBeGreaterThanOrEqual(128);
    expect(field[2 * 5 + 1]).toBeLessThan(128);
    expect(field[0]).toBeLessThan(field[2 * 5 + 1]!);
  });

  it("retains a diagonal gradient for a sloped boundary", () => {
    const width = 9;
    const height = 9;
    const binary = new Uint8Array(width * height);
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        binary[y * width + x] = x >= y ? 255 : 0;
      }
    }
    const field = buildSignedDistanceField(binary, width, height, 6);
    const x = 3;
    const y = 5;

    expect(field[y * width + x + 1]).toBeGreaterThan(
      field[y * width + x - 1]!,
    );
    expect(field[(y - 1) * width + x]).toBeGreaterThan(
      field[(y + 1) * width + x]!,
    );
  });
});
