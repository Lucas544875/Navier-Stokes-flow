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
  rotation: number;
}

export interface GlyphRenderLayout {
  placement: GlyphPlacement;
  fontSize: number;
  centerX: number;
  centerY: number;
  baseline: number;
  width: number;
  height: number;
}

export type GlyphInteractionMode = "translate" | "rotate";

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
  if (word.length === 0) {
    return [];
  }
  const fontSize = fitGlyphFontSize(context, word, width, height);
  context.font = fontDeclaration(fontSize);
  const advances = [...word].map(
    (character) => context.measureText(character).width,
  );
  const totalWidth = advances.reduce((sum, advance) => sum + advance, 0);
  let cursor = clamp(center.x, 0, 1) * width - totalWidth / 2;

  return [...word].map((character, id) => {
    const advance = advances[id] ?? 0;
    const placement: GlyphPlacement = {
      id,
      character,
      center: {
        x: (cursor + advance / 2) / width,
        y: clamp(center.y, 0, 1),
      },
      rotation: 0,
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
  if (placements.length === 0) {
    return [];
  }
  const fontSize = fitGlyphFontSize(context, word, width, height);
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
      width: Math.max(1, metrics.width),
      height: Math.max(
        1,
        metrics.actualBoundingBoxAscent +
          metrics.actualBoundingBoxDescent,
      ),
    };
  });
}

export function classifyGlyphGrab(
  layout: GlyphRenderLayout,
  point: NormalizedPoint,
  centerThreshold = 0.7,
): GlyphInteractionMode {
  const deltaX = point.x - layout.centerX;
  const deltaY = point.y - layout.centerY;
  const cosine = Math.cos(layout.placement.rotation);
  const sine = Math.sin(layout.placement.rotation);
  const localX = cosine * deltaX + sine * deltaY;
  const localY = -sine * deltaX + cosine * deltaY;
  const radiusX = Math.max(1, layout.width / 2);
  const radiusY = Math.max(1, layout.height / 2);
  const normalizedDistance = Math.hypot(
    localX / radiusX,
    localY / radiusY,
  );
  return normalizedDistance <= centerThreshold ? "translate" : "rotate";
}

export function fitGlyphFontSize(
  context: MeasuringContext,
  word: string,
  width: number,
  height: number,
): number {
  if (word.length === 0) {
    return 1;
  }
  const referenceSize = 100;
  context.font = fontDeclaration(referenceSize);
  const measurements = [...word].map((character) =>
    context.measureText(character),
  );
  const referenceWidth = measurements.reduce(
    (sum, measurement) => sum + measurement.width,
    0,
  );
  const wordMetrics = context.measureText(word);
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
