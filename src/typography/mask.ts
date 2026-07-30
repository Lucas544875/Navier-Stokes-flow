import type { ObstacleMask } from "../fluid/types";
import {
  fitTextLayout,
  fontDeclaration,
  type NormalizedPoint,
} from "./layout";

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
    width: number,
    height: number,
    center: NormalizedPoint,
  ): ObstacleMask {
    this.canvas.width = width;
    this.canvas.height = height;
    this.context.clearRect(0, 0, width, height);

    const layout = fitTextLayout(
      this.context,
      word,
      width,
      height,
      center,
    );
    this.context.font = fontDeclaration(layout.fontSize);
    this.context.textAlign = "center";
    this.context.textBaseline = "alphabetic";
    this.context.fillStyle = "#fff";
    this.context.fillText(layout.word, layout.centerX, layout.baseline);

    const rgba = this.context.getImageData(0, 0, width, height).data;
    const binary = new Uint8Array(width * height);
    for (let index = 0; index < binary.length; index += 1) {
      const alpha = rgba[index * 4 + 3] ?? 0;
      binary[index] = alpha >= 112 ? 255 : 0;
    }

    return { width, height, data: binary };
  }
}

export function hitTestMask(
  mask: ObstacleMask,
  normalizedX: number,
  normalizedY: number,
): boolean {
  if (
    normalizedX < 0 ||
    normalizedX > 1 ||
    normalizedY < 0 ||
    normalizedY > 1
  ) {
    return false;
  }
  const x = Math.min(
    mask.width - 1,
    Math.floor(normalizedX * mask.width),
  );
  const y = Math.min(
    mask.height - 1,
    Math.floor(normalizedY * mask.height),
  );
  return (mask.data[y * mask.width + x] ?? 0) > 0;
}
