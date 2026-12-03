// Extra word-generation rules for languages that need them. Languages are
// matched by their English name, as sent in ?lang= (case doesn't matter).

interface LanguageRules {
  // Letters a word must contain, so a romanized answer ("shalom") is dropped
  script: RegExp;
  // Added to the request for a list of words
  wordListNote?: string;
  // Added to the "is this a real word?" check
  realWordNote?: string;
}

const CYRILLIC: LanguageRules = { script: /\p{Script=Cyrillic}/u };

const RULES: Record<string, LanguageRules> = {
  arabic: {
    script: /\p{Script=Arabic}/u,
    wordListNote: " Write the words in Arabic script without diacritics (no harakat).",
  },
  hebrew: {
    script: /\p{Script=Hebrew}/u,
    wordListNote: " Write the words in Hebrew script without vowel points (no niqqud).",
  },
  // Usually written in kanji, which are only 1–2 characters a word: ask for
  // kana spellings so words are long enough to scramble
  japanese: {
    script: /[\p{Script=Hiragana}\p{Script=Katakana}]/u,
    wordListNote:
      " Write every word entirely in hiragana or katakana, with no kanji, and count each kana as one character.",
    realWordNote: " (written in hiragana or katakana)",
  },
  greek: { script: /\p{Script=Greek}/u },
  russian: CYRILLIC,
  ukrainian: CYRILLIC,
  bulgarian: CYRILLIC,
  serbian: CYRILLIC,
};

function rulesFor(language: string): LanguageRules | undefined {
  return RULES[language.trim().toLowerCase()];
}

export function wordListNote(language: string): string {
  return rulesFor(language)?.wordListNote ?? "";
}

export function realWordNote(language: string): string {
  return rulesFor(language)?.realWordNote ?? "";
}

// Whether a word is written in the language's letters (any word, for
// languages without a rule)
export function fitsLanguage(word: string, language: string): boolean {
  return rulesFor(language)?.script.test(word) ?? true;
}
