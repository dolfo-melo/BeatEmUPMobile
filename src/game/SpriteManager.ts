
/**
 * SECTION: SPRITE MANAGER
 * Summary: Loads sprite sheets from the public/sprite folder and provides
 * a method to draw individual frames. Handles different grid layouts
 * per sprite sheet (e.g., 1x6 row or 2x3 grid).
 * Supports per-sprite vertical offset (offsetY) to align animations,
 * and caches extracted frames as ImageBitmap for better performance.
 */

export interface SpriteSheetConfig {
  /** Path to the sprite sheet image (relative to public/) */
  path: string;
  /** Total number of frames in the sprite sheet */
  frameCount: number;
  /** Number of columns in the sprite sheet grid */
  columns: number;
  /** Number of rows in the sprite sheet grid */
  rows: number;
  /** Vertical pixel offset to align this animation with others (negative = up) */
  offsetY?: number;
  /** Starting frame index in the grid (to select a specific row). Default: 0 */
  startFrame?: number;
}

export class SpriteManager {
  private static images: Map<string, HTMLImageElement> = new Map();
  private static configs: Map<string, SpriteSheetConfig> = new Map();
  private static loaded: Map<string, boolean> = new Map();
  private static loadingInProgress: Map<string, boolean> = new Map();
  /** Cache of pre-extracted frame bitmaps: key → frame index → ImageBitmap */
  private static frameCache: Map<string, Map<number, ImageBitmap>> = new Map();

  /**
   * Registers and begins loading a sprite sheet. 
   * If the key is already registered and loaded, it returns immediately to save memory.
   */
  register(key: string, config: SpriteSheetConfig) {
    // If already registered or loading, skip redundant work
    if (SpriteManager.configs.has(key)) return;
    if (SpriteManager.loadingInProgress.has(key)) return;

    SpriteManager.configs.set(key, config);
    SpriteManager.loaded.set(key, false);
    SpriteManager.loadingInProgress.set(key, true);

    const img = new Image();
    img.src = config.path;
    img.onload = () => {
      SpriteManager.loaded.set(key, true);
      SpriteManager.loadingInProgress.delete(key);
      // Pre-extract frames into ImageBitmap cache for performance
      this.cacheFrames(key, img, config);
    };
    img.onerror = () => {
      SpriteManager.loadingInProgress.delete(key);
      console.warn(`SpriteManager: Failed to load sprite "${key}" from ${config.path}`);
    };
    SpriteManager.images.set(key, img);
  }

  /**
   * Pre-extracts individual frames from a sprite sheet into ImageBitmap cache.
   * This avoids recalculating source rectangles every draw call.
   */
  private async cacheFrames(key: string, img: HTMLImageElement, config: SpriteSheetConfig) {
    if (SpriteManager.frameCache.has(key)) return;

    const cache = new Map<number, ImageBitmap>();
    const frameW = img.naturalWidth / config.columns;
    const frameH = img.naturalHeight / config.rows;

    for (let i = 0; i < config.frameCount; i++) {
      const globalFrame = i + (config.startFrame ?? 0);
      const col = globalFrame % config.columns;
      const row = Math.floor(globalFrame / config.columns);
      const sx = col * frameW;
      const sy = row * frameH;

      try {
        const bitmap = await createImageBitmap(img, sx, sy, frameW, frameH);
        cache.set(i, bitmap);
      } catch {
        // Fallback: will use direct drawImage if bitmap creation fails
      }
    }

    SpriteManager.frameCache.set(key, cache);
  }

  /**
   * Returns true if the sprite sheet for the given key is loaded and ready.
   */
  isReady(key: string): boolean {
    return SpriteManager.loaded.get(key) === true;
  }

  /**
   * Returns the frame dimensions for a loaded sprite.
   */
  getFrameSize(key: string): { width: number; height: number } | null {
    const img = SpriteManager.images.get(key);
    const config = SpriteManager.configs.get(key);
    if (!img || !config || !SpriteManager.loaded.get(key)) return null;
    return {
      width: img.naturalWidth / config.columns,
      height: img.naturalHeight / config.rows,
    };
  }

  /**
   * Returns the configured offsetY for a sprite key (defaults to 0).
   */
  getOffsetY(key: string): number {
    const config = SpriteManager.configs.get(key);
    return config?.offsetY ?? 0;
  }

  /**
   * Draws a specific frame from a sprite sheet onto the canvas.
   * Uses shared static cache for memory efficiency.
   */
  drawFrame(
    ctx: CanvasRenderingContext2D,
    key: string,
    frameIndex: number,
    x: number,
    y: number,
    facing: 1 | -1,
    scale: number = 1,
    alpha: number = 1
  ): boolean {
    const img = SpriteManager.images.get(key);
    const config = SpriteManager.configs.get(key);
    if (!img || !config || !SpriteManager.loaded.get(key)) return false;

    const frameW = img.naturalWidth / config.columns;
    const frameH = img.naturalHeight / config.rows;

    // Clamp frame index
    const frame = Math.min(frameIndex, config.frameCount - 1);

    // Destination size
    const destW = frameW * scale;
    const destH = frameH * scale;

    // Apply per-sprite vertical offset
    const oY = (config.offsetY ?? 0) * scale;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y + oY);

    if (facing === -1) {
      ctx.scale(-1, 1);
    }

    // Use shared frame cache
    const cachedFrames = SpriteManager.frameCache.get(key);
    const cachedBitmap = cachedFrames?.get(frame);

    if (cachedBitmap) {
      ctx.drawImage(
        cachedBitmap,
        -destW / 2, -destH,
        destW, destH
      );
    } else {
      const globalFrame = frame + (config.startFrame ?? 0);
      const col = globalFrame % config.columns;
      const row = Math.floor(globalFrame / config.columns);
      const srcX = col * frameW;
      const srcY = row * frameH;

      ctx.drawImage(
        img,
        srcX, srcY, frameW, frameH,
        -destW / 2, -destH,
        destW, destH
      );
    }

    ctx.restore();
    return true;
  }
}
