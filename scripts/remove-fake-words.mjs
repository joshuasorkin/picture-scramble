// Removes stored words that aren't real: made-up or truncated words such as
// "actanor", "exatant" and "whistlebl", saved before generated words were
// checked with isRealWord(), and words with characters other than letters
// ("table+", "t-shirt"). The app reuses stored words, so these kept coming
// back as puzzles.
//
// Run with: node --env-file=.env.local scripts/remove-fake-words.mjs [options]
//
//   (no options)       List the words that would be removed. Asks gpt-6-luna
//                      about each word (one cheap call per word) but changes
//                      nothing.
//   --apply            Delete those words and their Image documents, so the
//                      app stops reusing them. Image files stay in R2, so
//                      old games and shared links keep their pictures.
//   --language=NAME    Check words stored under this language instead of
//                      English (matched ignoring case). Many stored
//                      "languages" are really topics or joke languages
//                      ("virology", "klingon"), where a yes/no check is
//                      unreliable, so only one language is checked at a time.
//
// Words with characters other than letters are listed for every language.
// Uploaded words are never touched. Words in src/data/wordlist4to9.txt are
// trusted without asking.

import fs from "fs";
import mongoose from "mongoose";
import OpenAI from "openai";

const args = process.argv.slice(2);
const apply = args.includes("--apply");
const language = args.find((a) => a.startsWith("--language="))?.slice("--language=".length) ?? "English";

function requireEnv(name) {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set`);
  return value;
}

const CHAT_MODEL = "gpt-6-luna";
const CONCURRENCY = 8;
const LETTERS_ONLY = /^\p{L}+$/u;

const openai = new OpenAI();
const wordList = new Set(
  fs.readFileSync(new URL("../src/data/wordlist4to9.txt", import.meta.url), "utf8").split("\n").filter(Boolean)
);

// Same question as isRealWord() in src/lib/openai/generate-word.ts
async function isRealWord(word, lang) {
  const response = await openai.chat.completions.create({
    model: CHAT_MODEL,
    messages: [
      {
        role: "user",
        content: `Is "${word}" a real, correctly spelled, complete ${lang} word? Answer only yes or no.`,
      },
    ],
    max_completion_tokens: 10,
    reasoning_effort: "none",
  });
  return /^\W*yes\b/i.test(response.choices[0]?.message?.content ?? "");
}

// Runs fn over items, a few at a time
async function mapLimit(items, limit, fn) {
  const results = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: limit }, async () => {
      while (next < items.length) {
        const i = next++;
        results[i] = await fn(items[i], i);
      }
    })
  );
  return results;
}

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Connect exactly as the app does, so this reads the same database
await mongoose.connect(requireEnv("MONGO_URI"));
const db = mongoose.connection.db;
const words = db.collection("words");
const images = db.collection("images");

try {
  console.log(`Database "${db.databaseName}"\n`);
  const all = await words
    .find({ uploaded: { $ne: true } }, { projection: { word: 1, language: 1, imageRef: 1 } })
    .toArray();

  const nonLetters = all.filter((w) => !LETTERS_ONLY.test(w.word ?? ""));
  console.log(`Words with characters other than letters (all languages): ${nonLetters.length}`);
  for (const w of nonLetters) console.log(`  ${JSON.stringify(w.word)} (${w.language})`);

  const inLanguage = new RegExp(`^${escape(language)}$`, "i");
  const toCheck = all.filter(
    (w) => inLanguage.test(w.language) && LETTERS_ONLY.test(w.word) && !wordList.has(w.word.toLowerCase())
  );
  const trusted = all.filter((w) => inLanguage.test(w.language) && wordList.has(w.word.toLowerCase())).length;
  console.log(
    `\nChecking ${toCheck.length} ${language} words with ${CHAT_MODEL} (${trusted} more are in the word list)...`
  );

  let failed = 0;
  const real = await mapLimit(toCheck, CONCURRENCY, async (w) => {
    try {
      return await isRealWord(w.word, language);
    } catch (err) {
      failed++;
      console.error(`  Couldn't check "${w.word}", keeping it: ${err.message}`);
      return true;
    }
  });
  const fake = toCheck.filter((_, i) => !real[i]);
  console.log(`\nNot real words: ${fake.length}`);
  console.log(`  ${fake.map((w) => w.word).sort().join(", ")}`);

  const remove = [...nonLetters, ...fake];
  const totals = { nonLetters: nonLetters.length, fake: fake.length, unchecked: failed, wordsDeleted: 0, imagesDeleted: 0 };

  if (apply && remove.length > 0) {
    const imageIds = remove.map((w) => w.imageRef).filter(Boolean);
    totals.imagesDeleted = (
      await images.deleteMany({ _id: { $in: imageIds }, "objects.uploaded": { $ne: true } })
    ).deletedCount;
    totals.wordsDeleted = (
      await words.deleteMany({ _id: { $in: remove.map((w) => w._id) }, uploaded: { $ne: true } })
    ).deletedCount;
  }

  console.log(`\n${apply ? "Done" : "Dry run, nothing changed (pass --apply to remove)"}`);
  console.log(totals);
} finally {
  await mongoose.disconnect();
}
