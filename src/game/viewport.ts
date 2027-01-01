// 16:9 logical viewport, preserving the original ~600px vertical scale.
export const STAGE_WIDTH = 1088;
export const STAGE_HEIGHT = 612;
export const ACTOR_MARGIN = 20;
export const SPAWN_MARGIN = 150;
export const FLOOR_TOP = Math.round(STAGE_HEIGHT * 250 / 600);
export const FLOOR_BOTTOM = STAGE_HEIGHT - ACTOR_MARGIN;
export function coverCrop(width: number, height: number) {
  const ratio = STAGE_WIDTH / STAGE_HEIGHT;
  const w = Math.min(width, height * ratio);
  const h = Math.min(height, width / ratio);
  return { x: (width-w)/2, y: (height-h)/2, w, h };
}
