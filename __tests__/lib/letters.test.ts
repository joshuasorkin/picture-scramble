import { describe, it, expect } from "vitest";
import { isRightToLeft, rackToWord, tileLetter, wordPositionsInRack } from "@/lib/game/letters";

describe("tileLetter", () => {
  it("shows letters in capitals", () => {
    expect(tileLetter("a")).toBe("A");
    expect(tileLetter("é")).toBe("É");
    expect(tileLetter("ж")).toBe("Ж");
    expect(tileLetter("ς")).toBe("Σ");
    expect(tileLetter("ı")).toBe("I");
  });

  it("keeps a letter whose capital is more than one letter", () => {
    expect(tileLetter("ß")).toBe("ß");
  });

  it("never changes the number of tiles", () => {
    for (const word of ["straße", "ışık", "σοφός", "người"]) {
      expect([...word].map(tileLetter).join("")).toHaveLength(word.length);
    }
  });
});

describe("right-to-left words", () => {
  it("are Hebrew or Arabic", () => {
    expect(isRightToLeft("שלום")).toBe(true);
    expect(isRightToLeft("كتاب")).toBe(true);
    expect(isRightToLeft("apple")).toBe(false);
    expect(isRightToLeft("ねこやなぎ")).toBe(false);
  });

  it("are read from the rack backwards", () => {
    // Laid out as a Hebrew reader would, first letter on the right
    expect(rackToWord("םולש", true)).toBe("שלום");
    expect(rackToWord("apple", false)).toBe("apple");
  });

  it("have their letter positions mirrored onto the rack", () => {
    expect(wordPositionsInRack([0, 1], 4, true)).toEqual([3, 2]);
    expect(wordPositionsInRack([0, 1], 4, false)).toEqual([0, 1]);
  });
});
