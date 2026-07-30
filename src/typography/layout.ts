export const WORD_FONT_FAMILY = '"Archivo Black"';
export const WORD_FONT_WEIGHT = 400;
export const WORD_MAX_WIDTH = 0.82;
export const WORD_MAX_HEIGHT = 0.34;

export interface NormalizedPoint {
  x: number;
  y: number;
}

export interface GlyphPlacement {
  id: number;
  character: string;
  center: NormalizedPoint;
}

export interface GlyphRenderLayout {
  placement: GlyphPlacement;
  fontSize: number;
  centerX: number;
  centerY: number;
  baseline: number;
}

interface TextMeasurement {
  width: number;
  actualBoundingBoxAscent: number;
  actualBoundingBoxDescent: number;
}

export interface MeasuringContext {
  font: string;
  textAlign: CanvasTextAlign;
  textBaseline: CanvasTextBaseline;
  measureText(text: string): TextMeasurement;
}

export function createGlyphPlacements(
  context: MeasuringContext,
  word: string,
  width: number,
  height: number,
  center: NormalizedPoint,
): GlyphPlacement[] {
  const safeWord = word || "FLOW";
  const fontSize = fitGlyphFontSize(context, safeWord, width, height);
  context.font = fontDeclaration(fontSize);
  const advances = [...safeWord].map(
    (character) => context.measureText(character).width,
  );
  const totalWidth = advances.reduce((sum, advance) => sum + advance, 0);
  let cursor = clamp(center.x, 0, 1) * width - totalWidth / 2;

  return [...safeWord].map((character, id) => {
    const advance = advances[id] ?? 0;
    const placement: GlyphPlacement = {
      id,
      character,
      center: {
        x: (cursor + advance / 2) / width,
        y: clamp(center.y, 0, 1),
      },
    };
    cursor += advance;
    return placement;
  });
}

export function layoutGlyphs(
  context: MeasuringContext,
  word: string,
  placements: readonly GlyphPlacement[],
  width: number,
  height: number,
): GlyphRenderLayout[] {
  const fontSize = fitGlyphFontSize(context, word || "FLOW", width, height);
  context.font = fontDeclaration(fontSize);
  context.textAlign = "center";
  context.textBaseline = "alphabetic";

  return placements.map((placement) => {
    const metrics = context.measureText(placement.character);
    const centerX = placement.center.x * width;
    const centerY = placement.center.y * height;
    return {
      placement,
      fontSize,
      centerX,
      centerY,
      baseline:
        centerY +
        (metrics.actualBoundingBoxAscent -
          metrics.actualBoundingBoxDescent) /
          2,
    };
  });
}

export function fitGlyphFontSize(
  context: MeasuringContext,
  word: string,
  width: number,
  height: number,
): number {
  const safeWord = word || "FLOW";
  const referenceSize = 100;
  context.font = fontDeclaration(referenceSize);
  const measurements = [...safeWord].map((character) =>
    context.measureText(character),
  );
  const referenceWidth = measurements.reduce(
    (sum, measurement) => sum + measurement.width,
    0,
  );
  const wordMetrics = context.measureText(safeWord);
  const referenceHeight = Math.max(
    1,
    wordMetrics.actualBoundingBoxAscent +
      wordMetrics.actualBoundingBoxDescent,
  );

  return Math.max(
    1,
    Math.min(
      (width * WORD_MAX_WIDTH * referenceSize) /
        Math.max(1, referenceWidth),
      (height * WORD_MAX_HEIGHT * referenceSize) / referenceHeight,
    ),
  );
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
