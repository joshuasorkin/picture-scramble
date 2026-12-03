import { describe, it, expect } from "vitest";
import { fitsLanguage, realWordNote, wordListNote } from "@/lib/game/language-rules";

describe("fitsLanguage", () => {
  it("needs the language's own letters", () => {
    expect(fitsLanguage("שלום", "Hebrew")).toBe(true);
    expect(fitsLanguage("shalom", "Hebrew")).toBe(false);
    expect(fitsLanguage("كتاب", "Arabic")).toBe(true);
    expect(fitsLanguage("кошка", "Russian")).toBe(true);
    expect(fitsLanguage("koshka", "russian")).toBe(false);
  });

  it("takes Japanese words with kana, alone or with kanji, but not kanji alone", () => {
    expect(fitsLanguage("ともだち", "Japanese")).toBe(true);
    expect(fitsLanguage("テレビゲーム", "Japanese")).toBe(true);
    expect(fitsLanguage("食べもの", "Japanese")).toBe(true);
    expect(fitsLanguage("四字熟語", "Japanese")).toBe(false);
  });

  it("takes any word in languages without a rule", () => {
    expect(fitsLanguage("apple", "English")).toBe(true);
    expect(fitsLanguage("café", "French")).toBe(true);
  });
});

describe("prompt notes", () => {
  it("ask for Japanese in kana and Hebrew without vowel points", () => {
    expect(wordListNote("Japanese")).toMatch(/hiragana or katakana/);
    expect(realWordNote("Japanese")).toMatch(/hiragana or katakana/);
    expect(wordListNote("Hebrew")).toMatch(/niqqud/);
  });

  it("add nothing for other languages", () => {
    expect(wordListNote("Spanish")).toBe("");
    expect(realWordNote("Spanish")).toBe("");
  });
});
