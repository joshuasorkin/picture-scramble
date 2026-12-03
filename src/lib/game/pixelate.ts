// Each picture starts pixelated, and every tap to sharpen it costs a point.
// Blocks across (and down) the picture at each level, coarsest first; past
// the last level the picture is shown at full resolution.
export const PIXEL_LEVELS = [8, 16, 32, 64] as const;
export const SHARPEN_COST = 1;
// A solve is always worth at least this much
export const MIN_PUZZLE_VALUE = 1;

// Blocks across the picture at a sharpen level, or null at full resolution
export function pixelBlocks(level: number): number | null {
  return PIXEL_LEVELS[level] ?? null;
}

export function canSharpen(level: number): boolean {
  return pixelBlocks(level) !== null;
}

// Points a puzzle is worth after losing some, never below the minimum
export function lowerPuzzleValue(value: number, by: number): number {
  return Math.max(MIN_PUZZLE_VALUE, value - by);
}
