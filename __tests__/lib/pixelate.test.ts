import { describe, it, expect } from "vitest";
import {
  canSharpen,
  lowerPuzzleValue,
  pixelBlocks,
  PIXEL_LEVELS,
} from "@/lib/game/pixelate";

describe("pixelBlocks", () => {
  it("gets finer at each level, then shows the picture sharp", () => {
    expect([0, 1, 2, 3, 4].map(pixelBlocks)).toEqual([8, 16, 32, 64, null]);
  });

  it("allows one sharpen per level", () => {
    const taps = PIXEL_LEVELS.map((_, level) => canSharpen(level));
    expect(taps).toEqual([true, true, true, true]);
    expect(canSharpen(PIXEL_LEVELS.length)).toBe(false);
  });
});

describe("lowerPuzzleValue", () => {
  it("takes points off but never goes below 1", () => {
    expect(lowerPuzzleValue(10, 1)).toBe(9);
    expect(lowerPuzzleValue(2, 1)).toBe(1);
    expect(lowerPuzzleValue(1, 1)).toBe(1);
  });
});
