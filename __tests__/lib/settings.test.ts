import { describe, it, expect } from "vitest";
import {
  DEFAULT_SETTINGS,
  LANGUAGES,
  MAX_TOPIC_LENGTH,
  cleanLanguage,
  cleanTopic,
  gameChoices,
  parseSettings,
  urlWithChoices,
} from "@/lib/game/settings";

describe("parseSettings", () => {
  it("uses the defaults when nothing is saved", () => {
    expect(parseSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(DEFAULT_SETTINGS).toEqual({ pixelate: false, language: "", topic: "" });
  });

  it("reads saved settings", () => {
    const saved = { pixelate: true, language: "Spanish", topic: "space" };
    expect(parseSettings(JSON.stringify(saved))).toEqual(saved);
  });

  it("falls back to the defaults for unreadable JSON", () => {
    expect(parseSettings("{not json")).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings("42")).toEqual(DEFAULT_SETTINGS);
  });

  it("defaults a bad or missing field without losing the rest", () => {
    expect(parseSettings(JSON.stringify({ pixelate: "no", topic: "space" }))).toEqual({
      ...DEFAULT_SETTINGS,
      topic: "space",
    });
    // Saved before language and topic existed
    expect(parseSettings(JSON.stringify({ pixelate: true }))).toEqual({
      ...DEFAULT_SETTINGS,
      pixelate: true,
    });
    expect(parseSettings(JSON.stringify({ language: 7 }))).toEqual(DEFAULT_SETTINGS);
  });

  it("cleans saved text and ignores settings it doesn't know", () => {
    expect(
      parseSettings(JSON.stringify({ language: " French ", topic: "  sea   life ", sound: true }))
    ).toEqual({ pixelate: false, language: "French", topic: "sea life" });
  });
});

describe("cleanLanguage and cleanTopic", () => {
  it("stores English as the default", () => {
    expect(cleanLanguage("English")).toBe("");
    expect(cleanLanguage(" english ")).toBe("");
    expect(cleanLanguage("Spanish")).toBe("Spanish");
  });

  it("caps the topic's length", () => {
    expect(cleanTopic("x".repeat(100))).toHaveLength(MAX_TOPIC_LENGTH);
  });
});

describe("gameChoices", () => {
  const saved = { ...DEFAULT_SETTINGS, language: "German", topic: "food" };

  it("uses the saved settings when the URL has none", () => {
    expect(gameChoices(new URLSearchParams(""), saved)).toEqual({ lang: "German", topic: "food" });
  });

  it("lets the URL win for the visit", () => {
    expect(gameChoices(new URLSearchParams("lang=Spanish&topic=space"), saved)).toEqual({
      lang: "Spanish",
      topic: "space",
    });
  });

  it("treats empty URL params and defaults as no choice", () => {
    expect(gameChoices(new URLSearchParams("lang=&topic="), DEFAULT_SETTINGS)).toEqual({
      lang: undefined,
      topic: undefined,
    });
    expect(gameChoices(new URLSearchParams("lang=English"), saved)).toEqual({
      lang: undefined,
      topic: "food",
    });
  });
});

describe("urlWithChoices", () => {
  it("sets the chosen language and topic and keeps other params", () => {
    const url = new URL(
      urlWithChoices("https://x.test/?utm_source=ad&lang=Spanish", { language: "French", topic: "sea life" })
    );
    expect(url.searchParams.get("lang")).toBe("French");
    expect(url.searchParams.get("topic")).toBe("sea life");
    expect(url.searchParams.get("utm_source")).toBe("ad");
  });

  it("removes them when set back to the default", () => {
    const url = new URL(
      urlWithChoices("https://x.test/?lang=Spanish&topic=space", { language: "", topic: " " })
    );
    expect(url.searchParams.has("lang")).toBe(false);
    expect(url.searchParams.has("topic")).toBe(false);
  });
});

describe("LANGUAGES", () => {
  it("lists English first as the default, then each language once", () => {
    expect(LANGUAGES[0]).toEqual({ value: "", label: "English" });
    const values = LANGUAGES.map((l) => l.value);
    expect(new Set(values).size).toBe(values.length);
    expect(LANGUAGES.length).toBeGreaterThan(30);
  });

  it("stores each language as itself (only English is the default)", () => {
    for (const { value } of LANGUAGES.slice(1)) expect(cleanLanguage(value)).toBe(value);
  });
});
