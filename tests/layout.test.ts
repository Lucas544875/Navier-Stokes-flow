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
    const size = Number.parseFloat(
      this.font.match(/([\d.]+)px/)?.[1] ?? "100",
    );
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

  it("uses the font's pair kerning for compact initial placement", () => {
    const kerningContext = {
      ...context,
      measureText(text: string) {
        const size = Number.parseFloat(
          this.font.match(/([\d.]+)px/)?.[1] ?? "100",
        );
        const pairAdjustment =
          [...text].slice(1).reduce((sum, character, index) => {
            const pair = `${text[index] ?? ""}${character}`;
            return sum + (pair === "AV" || pair === "VA" ? -0.08 * size : 0);
          }, 0);
        return {
          width: text.length * size * 0.72 + pairAdjustment,
          actualBoundingBoxAscent: size * 0.74,
          actualBoundingBoxDescent: size * 0.18,
        };
      },
    };
    const placements = createGlyphPlacements(
      kerningContext,
      "AVA",
      1000,
      1000,
      { x: 0.5, y: 0.5 },
    );
    const layouts = layoutGlyphs(
      kerningContext,
      "AVA",
      placements,
      1000,
      1000,
    );
    const glyphAdvance = (layouts[0]?.fontSize ?? 0) * 0.72;
    const firstGap =
      ((placements[1]?.center.x ?? 0) -
        (placements[0]?.center.x ?? 0)) *
      1000;
    const secondGap =
      ((placements[2]?.center.x ?? 0) -
        (placements[1]?.center.x ?? 0)) *
      1000;

    expect(firstGap).toBeLessThan(glyphAdvance);
    expect(secondGap).toBeLessThan(glyphAdvance);
    expect(placements[1]?.center.x).toBeCloseTo(0.5);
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
