import type { ObstacleMask } from "../fluid/types";
import {
  fontDeclaration,
  layoutGlyphs,
  type GlyphPlacement,
  type NormalizedPoint,
} from "./layout";

export interface GlyphObstacleMask extends ObstacleMask {
  /** Glyph placement id for each cell, or -1 when the cell is fluid. */
  glyphIds: Int16Array;
}

const BOUNDARY_SUPERSAMPLE = 2;
const BOUNDARY_DISTANCE_CELLS = 8;

export class TextMaskGenerator {
  private readonly canvas: HTMLCanvasElement;
  private readonly context: CanvasRenderingContext2D;

  constructor() {
    this.canvas = document.createElement("canvas");
    const context = this.canvas.getContext("2d", {
      alpha: true,
      willReadFrequently: true,
    });
    if (!context) {
      throw new Error("Canvas 2D is required to generate the text obstacle.");
    }
    this.context = context;
  }

  generate(
    word: string,
    placements: readonly GlyphPlacement[],
    width: number,
    height: number,
  ): GlyphObstacleMask {
    this.canvas.width = width;
    this.canvas.height = height;
    const binary = new Uint8Array(width * height);
    const glyphIds = new Int16Array(width * height);
    glyphIds.fill(-1);

    const layouts = layoutGlyphs(
      this.context,
      word,
      placements,
      width,
      height,
    );
    for (const layout of layouts) {
      if (layout.placement.character === " ") {
        continue;
      }
      this.context.clearRect(0, 0, width, height);
      this.context.font = fontDeclaration(layout.fontSize);
      this.context.textAlign = "center";
      this.context.textBaseline = "alphabetic";
      this.context.fillStyle = "#fff";
      this.context.save();
      this.context.translate(layout.centerX, layout.centerY);
      this.context.rotate(layout.placement.rotation);
      this.context.fillText(
        layout.placement.character,
        0,
        layout.baseline - layout.centerY,
      );
      this.context.restore();

      const rgba = this.context.getImageData(0, 0, width, height).data;
      for (let index = 0; index < binary.length; index += 1) {
        const alpha = rgba[index * 4 + 3] ?? 0;
        if (alpha >= 112) {
          binary[index] = 255;
          glyphIds[index] = layout.placement.id;
        }
      }
    }

    const boundaryField = this.generateBoundaryField(
      word,
      placements,
      binary,
      width,
      height,
    );
    return { width, height, data: binary, boundaryField, glyphIds };
  }

  private generateBoundaryField(
    word: string,
    placements: readonly GlyphPlacement[],
    binary: Uint8Array,
    width: number,
    height: number,
  ): Uint8Array {
    const scale = BOUNDARY_SUPERSAMPLE;
    const fieldWidth = width * scale;
    const fieldHeight = height * scale;
    this.canvas.width = fieldWidth;
    this.canvas.height = fieldHeight;
    this.context.clearRect(0, 0, fieldWidth, fieldHeight);

    const layouts = layoutGlyphs(
      this.context,
      word,
      placements,
      fieldWidth,
      fieldHeight,
    );
    this.context.fillStyle = "#fff";
    this.context.textAlign = "center";
    this.context.textBaseline = "alphabetic";
    for (const layout of layouts) {
      if (layout.placement.character === " ") {
        continue;
      }
      this.context.font = fontDeclaration(layout.fontSize);
      this.context.save();
      this.context.translate(layout.centerX, layout.centerY);
      this.context.rotate(layout.placement.rotation);
      this.context.fillText(
        layout.placement.character,
        0,
        layout.baseline - layout.centerY,
      );
      this.context.restore();
    }

    const rgba = this.context.getImageData(
      0,
      0,
      fieldWidth,
      fieldHeight,
    ).data;
    const highResolutionBinary = new Uint8Array(fieldWidth * fieldHeight);
    for (let index = 0; index < highResolutionBinary.length; index += 1) {
      highResolutionBinary[index] =
        (rgba[index * 4 + 3] ?? 0) >= 112 ? 255 : 0;
    }
    const highResolutionField = buildSignedDistanceField(
      highResolutionBinary,
      fieldWidth,
      fieldHeight,
      BOUNDARY_DISTANCE_CELLS * scale,
    );

    return downsampleBoundaryField(
      highResolutionField,
      binary,
      width,
      height,
      scale,
    );
  }
}

export function buildSignedDistanceField(
  binary: Uint8Array,
  width: number,
  height: number,
  maximumDistance = BOUNDARY_DISTANCE_CELLS,
): Uint8Array {
  if (binary.length !== width * height) {
    throw new Error("Binary mask dimensions do not match its data.");
  }
  const distanceToSolid = chamferDistance(binary, width, height, true);
  const distanceToFluid = chamferDistance(binary, width, height, false);
  const field = new Uint8Array(binary.length);
  const distanceScale = Math.max(1, maximumDistance) * 2;

  for (let index = 0; index < binary.length; index += 1) {
    const signedDistance =
      (binary[index] ?? 0) > 0
        ? Math.min(maximumDistance, distanceToFluid[index] ?? maximumDistance)
        : -Math.min(maximumDistance, distanceToSolid[index] ?? maximumDistance);
    const normalized = clamp(0.5 + signedDistance / distanceScale, 0, 1);
    field[index] = Math.round(normalized * 255);
  }
  return field;
}

export function hitTestMask(
  mask: ObstacleMask,
  normalizedX: number,
  normalizedY: number,
): boolean {
  return sampleMaskIndex(mask, normalizedX, normalizedY) !== null;
}

export function hitTestGlyphMask(
  mask: GlyphObstacleMask,
  normalizedX: number,
  normalizedY: number,
): number | null {
  const index = sampleMaskIndex(mask, normalizedX, normalizedY);
  if (index === null) {
    return null;
  }
  const glyphId = mask.glyphIds[index] ?? -1;
  return glyphId >= 0 ? glyphId : null;
}

function sampleMaskIndex(
  mask: ObstacleMask,
  normalizedX: number,
  normalizedY: number,
): number | null {
  if (
    normalizedX < 0 ||
    normalizedX > 1 ||
    normalizedY < 0 ||
    normalizedY > 1
  ) {
    return null;
  }
  const x = Math.min(
    mask.width - 1,
    Math.floor(normalizedX * mask.width),
  );
  const y = Math.min(
    mask.height - 1,
    Math.floor(normalizedY * mask.height),
  );
  const index = y * mask.width + x;
  return (mask.data[index] ?? 0) > 0 ? index : null;
}

export function moveGlyph(
  placements: GlyphPlacement[],
  glyphId: number,
  center: NormalizedPoint,
): boolean {
  const glyph = placements.find((placement) => placement.id === glyphId);
  if (!glyph) {
    return false;
  }
  glyph.center = center;
  return true;
}

function chamferDistance(
  binary: Uint8Array,
  width: number,
  height: number,
  targetSolid: boolean,
): Float32Array {
  const infinity = width + height;
  const diagonal = Math.SQRT2;
  const result = new Float32Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    result[index] = ((binary[index] ?? 0) > 0) === targetSolid ? 0 : infinity;
  }

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const index = y * width + x;
      let distance = result[index] ?? infinity;
      if (x > 0) {
        distance = Math.min(distance, (result[index - 1] ?? infinity) + 1);
      }
      if (y > 0) {
        distance = Math.min(distance, (result[index - width] ?? infinity) + 1);
        if (x > 0) {
          distance = Math.min(
            distance,
            (result[index - width - 1] ?? infinity) + diagonal,
          );
        }
        if (x + 1 < width) {
          distance = Math.min(
            distance,
            (result[index - width + 1] ?? infinity) + diagonal,
          );
        }
      }
      result[index] = distance;
    }
  }

  for (let y = height - 1; y >= 0; y -= 1) {
    for (let x = width - 1; x >= 0; x -= 1) {
      const index = y * width + x;
      let distance = result[index] ?? infinity;
      if (x + 1 < width) {
        distance = Math.min(distance, (result[index + 1] ?? infinity) + 1);
      }
      if (y + 1 < height) {
        distance = Math.min(distance, (result[index + width] ?? infinity) + 1);
        if (x > 0) {
          distance = Math.min(
            distance,
            (result[index + width - 1] ?? infinity) + diagonal,
          );
        }
        if (x + 1 < width) {
          distance = Math.min(
            distance,
            (result[index + width + 1] ?? infinity) + diagonal,
          );
        }
      }
      result[index] = distance;
    }
  }
  return result;
}

function downsampleBoundaryField(
  source: Uint8Array,
  binary: Uint8Array,
  width: number,
  height: number,
  scale: number,
): Uint8Array {
  const sourceWidth = width * scale;
  const result = new Uint8Array(width * height);
  const sampleCount = scale * scale;

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      let sum = 0;
      for (let offsetY = 0; offsetY < scale; offsetY += 1) {
        for (let offsetX = 0; offsetX < scale; offsetX += 1) {
          const sourceIndex =
            (y * scale + offsetY) * sourceWidth + x * scale + offsetX;
          sum += source[sourceIndex] ?? 0;
        }
      }
      const index = y * width + x;
      const averaged = Math.round(sum / sampleCount);
      result[index] =
        (binary[index] ?? 0) > 0
          ? Math.max(128, averaged)
          : Math.min(127, averaged);
    }
  }
  return result;
}

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(maximum, Math.max(minimum, value));
}
