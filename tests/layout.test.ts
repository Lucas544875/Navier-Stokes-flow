import { describe, expect, it } from "vitest";
import {
  classifyGlyphGrab,
  createGlyphPlacements,
  layoutGlyphs,
  sanitizeWord,
} from "../src/typography/layout";

const context = {
  font: "",
  textAlign: "left" as CanvasTextAlign,
  textBaseline: "alphabetic" as CanvasTextBaseline,
  measureText(text: string) {
    const size = Number.parseFloat(this.font.match(/[\d.]+/)?.[0] ?? "100");
    return {
      width: text.length * size * 0.72,
      actualBoundingBoxAscent: size * 0.74,
      actualBoundingBoxDescent: size * 0.18,
    };
  },
};

describe("glyph layout", () => {
  it("fits a long word and gives every glyph an independent center", () => {
    const placements = createGlyphPlacements(
      context,
      "TURBULENCE",
      1200,
      600,
      {
        x: 0.4,
        y: 0.65,
      },
    );
    const layouts = layoutGlyphs(
      context,
      "TURBULENCE",
      placements,
      1200,
      600,
    );

    expect(placements).toHaveLength(10);
    expect(placements[0]?.center.x).toBeLessThan(0.4);
    expect(placements.at(-1)?.center.x).toBeGreaterThan(0.4);
    expect(placements.every((glyph) => glyph.center.y === 0.65)).toBe(true);
    expect((layouts[0]?.fontSize ?? 0) * 10 * 0.72).toBeLessThanOrEqual(
      1200 * 0.82 + 1,
    );
  });

  it("keeps moved glyph coordinates independent", () => {
    const placements = createGlyphPlacements(context, "FLOW", 800, 400, {
      x: 0.4,
      y: 0.5,
    });
    const originalSecond = { ...placements[1]!.center };
    placements[0]!.center = { x: 0.1, y: 0.2 };
    expect(placements[1]?.center).toEqual(originalSecond);
  });

  it("preserves an empty word as an empty glyph collection", () => {
    expect(
      createGlyphPlacements(context, "", 800, 400, { x: 0.5, y: 0.5 }),
    ).toEqual([]);
    expect(sanitizeWord("")).toBe("");
  });

  it("uses the glyph centre for translation and its edge for rotation", () => {
    const placement = {
      id: 0,
      character: "F",
      center: { x: 0.5, y: 0.5 },
      rotation: Math.PI / 4,
    };
    const layout = {
      placement,
      fontSize: 100,
      centerX: 200,
      centerY: 150,
      baseline: 180,
      width: 80,
      height: 120,
    };

    expect(classifyGlyphGrab(layout, { x: 200, y: 150 })).toBe("translate");
    expect(classifyGlyphGrab(layout, { x: 242, y: 108 })).toBe("rotate");
  });
});

describe("sanitizeWord", () => {
  it("normalizes input for the supported display alphabet", () => {
    expect(sanitizeWord("  flow! 日本語  01 ")).toBe(" FLOW 01 ");
  });
});
