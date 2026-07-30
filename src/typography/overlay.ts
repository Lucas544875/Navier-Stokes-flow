import {
  createGlyphPlacements,
  fontDeclaration,
  layoutGlyphs,
  type GlyphPlacement,
  type NormalizedPoint,
} from "./layout";

export class TextOverlayRenderer {
  private readonly context: CanvasRenderingContext2D;
  private cssWidth = 1;
  private cssHeight = 1;
  private scale = 1;

  constructor(private readonly canvas: HTMLCanvasElement) {
    const context = canvas.getContext("2d", { alpha: true });
    if (!context) {
      throw new Error("Canvas 2D is required for sharp text rendering.");
    }
    this.context = context;
  }

  resize(cssWidth: number, cssHeight: number): void {
    this.cssWidth = Math.max(1, cssWidth);
    this.cssHeight = Math.max(1, cssHeight);
    this.scale = Math.min(window.devicePixelRatio || 1, 2.5);
    this.canvas.width = Math.round(this.cssWidth * this.scale);
    this.canvas.height = Math.round(this.cssHeight * this.scale);
    this.canvas.style.width = `${this.cssWidth}px`;
    this.canvas.style.height = `${this.cssHeight}px`;
    this.context.setTransform(this.scale, 0, 0, this.scale, 0, 0);
  }

  createPlacements(
    word: string,
    center: NormalizedPoint,
  ): GlyphPlacement[] {
    return createGlyphPlacements(
      this.context,
      word,
      this.cssWidth,
      this.cssHeight,
      center,
    );
  }

  draw(
    word: string,
    placements: readonly GlyphPlacement[],
    draggedGlyphId: number | null = null,
  ): void {
    this.context.setTransform(this.scale, 0, 0, this.scale, 0, 0);
    this.context.clearRect(0, 0, this.cssWidth, this.cssHeight);
    const layouts = layoutGlyphs(
      this.context,
      word,
      placements,
      this.cssWidth,
      this.cssHeight,
    );

    const orderedLayouts =
      draggedGlyphId === null
        ? layouts
        : [
            ...layouts.filter(
              (layout) => layout.placement.id !== draggedGlyphId,
            ),
            ...layouts.filter(
              (layout) => layout.placement.id === draggedGlyphId,
            ),
          ];

    for (const layout of orderedLayouts) {
      const dragging = layout.placement.id === draggedGlyphId;
      this.context.font = fontDeclaration(layout.fontSize);
      this.context.textAlign = "center";
      this.context.textBaseline = "alphabetic";
      this.context.lineJoin = "round";

      const glow = Math.max(7, layout.fontSize * 0.035);
      this.context.shadowColor = dragging
        ? "rgba(210, 240, 255, 0.42)"
        : "rgba(160, 210, 255, 0.25)";
      this.context.shadowBlur = glow;
      this.context.fillStyle = dragging
        ? "rgba(248, 250, 246, 0.98)"
        : "rgba(235, 238, 232, 0.94)";
      this.context.fillText(
        layout.placement.character,
        layout.centerX,
        layout.baseline,
      );

      this.context.shadowBlur = 0;
      this.context.lineWidth = Math.max(1, layout.fontSize * 0.006);
      this.context.strokeStyle = "rgba(255, 255, 255, 0.7)";
      this.context.strokeText(
        layout.placement.character,
        layout.centerX,
        layout.baseline,
      );
    }
  }
}
