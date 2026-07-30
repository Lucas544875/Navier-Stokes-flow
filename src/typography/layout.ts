export const WORD_FONT_FAMILY = '"Archivo Black"';
export const WORD_FONT_WEIGHT = 400;
export const WORD_MAX_WIDTH = 0.82;
export const WORD_MAX_HEIGHT = 0.34;

export interface NormalizedPoint {
  x: number;
  y: number;
}

export interface TextLayout {
  word: string;
  width: number;
  height: number;
  centerX: number;
  centerY: number;
  fontSize: number;
  baseline: number;
}

interface TextMeasurement {
  width: number;
  actualBoundingBoxAscent: number;
  actualBoundingBoxDescent: number;
}

interface MeasuringContext {
  font: string;
  textAlign: CanvasTextAlign;
  textBaseline: CanvasTextBaseline;
  measureText(text: string): TextMeasurement;
}

export function fitTextLayout(
  context: MeasuringContext,
  word: string,
  width: number,
  height: number,
  center: NormalizedPoint,
): TextLayout {
  const safeWord = word || "FLOW";
  const referenceSize = 100;
  context.font = fontDeclaration(referenceSize);
  const reference = context.measureText(safeWord);
  const measuredHeight = Math.max(
    1,
    reference.actualBoundingBoxAscent + reference.actualBoundingBoxDescent,
  );
  const fontSize = Math.max(
    1,
    Math.min(
      (width * WORD_MAX_WIDTH * referenceSize) /
        Math.max(1, reference.width),
      (height * WORD_MAX_HEIGHT * referenceSize) / measuredHeight,
    ),
  );

  context.font = fontDeclaration(fontSize);
  context.textAlign = "center";
  context.textBaseline = "alphabetic";
  const finalMetrics = context.measureText(safeWord);
  const centerX = clamp(center.x, 0, 1) * width;
  const centerY = clamp(center.y, 0, 1) * height;
  const baseline =
    centerY +
    (finalMetrics.actualBoundingBoxAscent -
      finalMetrics.actualBoundingBoxDescent) /
      2;

  return {
    word: safeWord,
    width,
    height,
    centerX,
    centerY,
    fontSize,
    baseline,
  };
}

export function fontDeclaration(fontSize: number): string {
  return `${WORD_FONT_WEIGHT} ${fontSize}px ${WORD_FONT_FAMILY}, sans-serif`;
}

export function sanitizeWord(value: string): string {
  return value
    .toUpperCase()
    .replace(/[^A-Z0-9 _-]/g, "")
    .replace(/\s+/g, " ")
    .slice(0, 18);
}

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(maximum, Math.max(minimum, value));
}
