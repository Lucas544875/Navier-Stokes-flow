import { describe, expect, it } from "vitest";
import { fitTextLayout, sanitizeWord } from "../src/typography/layout";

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

describe("fitTextLayout", () => {
  it("fits a long word and preserves its normalized center", () => {
    const layout = fitTextLayout(context, "TURBULENCE", 1200, 600, {
      x: 0.4,
      y: 0.65,
    });
    expect(layout.centerX).toBe(480);
    expect(layout.centerY).toBe(390);
    expect(layout.fontSize * 10 * 0.72).toBeLessThanOrEqual(1200 * 0.82 + 1);
  });
});

describe("sanitizeWord", () => {
  it("normalizes input for the supported display alphabet", () => {
    expect(sanitizeWord("  flow! 日本語  01 ")).toBe(" FLOW 01 ");
  });
});
