import { z } from "zod";

// Player preferences, kept in the browser (localStorage) rather than on the
// server: there are no accounts, so a setting belongs to the device.
export interface Settings {
  // Start each picture blocky, to be sharpened a point at a time
  pixelate: boolean;
  // Language the words are in, as its English name; "" for the default
  language: string;
  // Theme the words are picked from; "" for any
  topic: string;
}

export const DEFAULT_SETTINGS: Settings = { pixelate: false, language: "", topic: "" };

export const SETTINGS_STORAGE_KEY = "wildwords-settings";

export const MAX_LANGUAGE_LENGTH = 40;
export const MAX_TOPIC_LENGTH = 60;

// Languages offered in settings: the value is sent to the server (and on to
// the word prompt), the label is the language's own name. Each letter must be
// one tile: Latin, Greek, Cyrillic, Hebrew and Arabic letters (read right to
// left, see letters.ts), and Japanese kana (words are asked for in kana, see
// language-rules.ts). Scripts that write vowels as marks on letters (Hindi,
// Thai) never pass the letters-only word check, and Chinese words are rarely
// 4+ characters, so those aren't offered.
const OTHER_LANGUAGES: { value: string; label: string }[] = [
  { value: "Afrikaans", label: "Afrikaans" },
  { value: "Arabic", label: "العربية" },
  { value: "Hebrew", label: "עברית" },
  { value: "Japanese", label: "日本語" },
  { value: "Basque", label: "Euskara" },
  { value: "Bulgarian", label: "Български" },
  { value: "Catalan", label: "Català" },
  { value: "Croatian", label: "Hrvatski" },
  { value: "Czech", label: "Čeština" },
  { value: "Danish", label: "Dansk" },
  { value: "Dutch", label: "Nederlands" },
  { value: "Esperanto", label: "Esperanto" },
  { value: "Estonian", label: "Eesti" },
  { value: "Filipino", label: "Filipino" },
  { value: "Finnish", label: "Suomi" },
  { value: "French", label: "Français" },
  { value: "Galician", label: "Galego" },
  { value: "German", label: "Deutsch" },
  { value: "Greek", label: "Ελληνικά" },
  { value: "Hungarian", label: "Magyar" },
  { value: "Icelandic", label: "Íslenska" },
  { value: "Indonesian", label: "Bahasa Indonesia" },
  { value: "Irish", label: "Gaeilge" },
  { value: "Italian", label: "Italiano" },
  { value: "Latin", label: "Latina" },
  { value: "Latvian", label: "Latviešu" },
  { value: "Lithuanian", label: "Lietuvių" },
  { value: "Malay", label: "Bahasa Melayu" },
  { value: "Maori", label: "Te Reo Māori" },
  { value: "Norwegian", label: "Norsk" },
  { value: "Polish", label: "Polski" },
  { value: "Portuguese", label: "Português" },
  { value: "Romanian", label: "Română" },
  { value: "Russian", label: "Русский" },
  { value: "Serbian", label: "Српски" },
  { value: "Slovak", label: "Slovenčina" },
  { value: "Slovenian", label: "Slovenščina" },
  { value: "Spanish", label: "Español" },
  { value: "Swahili", label: "Kiswahili" },
  { value: "Swedish", label: "Svenska" },
  { value: "Turkish", label: "Türkçe" },
  { value: "Ukrainian", label: "Українська" },
  { value: "Vietnamese", label: "Tiếng Việt" },
  { value: "Welsh", label: "Cymraeg" },
];

// English (the default) first, then by their own names (grouped by alphabet:
// Latin, Greek, Cyrillic, Hebrew, Arabic, Japanese)
export const LANGUAGES: { value: string; label: string }[] = [
  { value: "", label: "English" },
  ...[...OTHER_LANGUAGES].sort((a, b) => a.label.localeCompare(b.label, "en")),
];

// Trimmed, length-capped text; "English" is the default, so it is stored as ""
export function cleanLanguage(value: string): string {
  const language = value.trim().slice(0, MAX_LANGUAGE_LENGTH);
  return language.toLowerCase() === "english" ? "" : language;
}

export function cleanTopic(value: string): string {
  return value.trim().replace(/\s+/g, " ").slice(0, MAX_TOPIC_LENGTH);
}

// Each field falls back to its default on its own, so a bad or older saved
// value never loses the others
const settingsSchema = z.object({
  pixelate: z.boolean().catch(DEFAULT_SETTINGS.pixelate),
  language: z.string().transform(cleanLanguage).catch(DEFAULT_SETTINGS.language),
  topic: z.string().transform(cleanTopic).catch(DEFAULT_SETTINGS.topic),
});

// Settings from their saved JSON; anything missing or unreadable is the default
export function parseSettings(raw: string | null): Settings {
  if (!raw) return DEFAULT_SETTINGS;
  try {
    const parsed = settingsSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : DEFAULT_SETTINGS;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export interface GameChoices {
  lang?: string;
  topic?: string;
}

// Language and topic for new games: a ?lang= or ?topic= in the URL (such as
// from a shared link) wins for the visit, otherwise the saved setting
export function gameChoices(search: URLSearchParams, settings: Settings): GameChoices {
  const lang = cleanLanguage(search.get("lang") || settings.language);
  const topic = cleanTopic(search.get("topic") || settings.topic);
  return { lang: lang || undefined, topic: topic || undefined };
}

// The page URL with ?lang= and ?topic= set to newly chosen settings (removed
// when default), so the URL and share links match what is being played
export function urlWithChoices(href: string, settings: Pick<Settings, "language" | "topic">): string {
  const url = new URL(href);
  const set = (key: string, value: string) =>
    value ? url.searchParams.set(key, value) : url.searchParams.delete(key);
  set("lang", cleanLanguage(settings.language));
  set("topic", cleanTopic(settings.topic));
  return url.toString();
}
