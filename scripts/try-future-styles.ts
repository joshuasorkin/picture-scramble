// Experiment for issue #5: what happens to the art style and picture when the
// time-and-place style is asked for a future year (e.g. 2030)? Uses the app's
// own style prompt and picture prompt, saves the pictures and their styles to
// a folder, and writes nothing to the database or R2.
//
// Run with:
//   JITI_ALIAS="{\"@/\":\"$PWD/src/\"}" node --env-file=.env.local \
//     node_modules/jiti/lib/jiti-cli.mjs scripts/try-future-styles.ts OUT_DIR [YEAR ...]
//
// Each year gets one sample, at a random populated place, for a word from
// WORDS in turn. Costs about $0.02 per sample (one style description, one
// medium-quality image).

import fs from "fs";
import path from "path";
import { describeArtStyle } from "@/lib/openai/describe-art-style";
import { buildPicturePrompt, IMAGE_MODEL } from "@/lib/openai/generate-picture";
import { getOpenAIClient } from "@/lib/openai/client";
import { formatYear, randomArtOrigin, type Place } from "@/lib/game/art-style";

const WORDS = ["lantern", "bicycle", "teapot", "giraffe", "umbrella", "castle"];
const DEFAULT_YEARS = [2030, 2050, 2100, 2300, 3000];

const [outDir, ...yearArgs] = process.argv.slice(2);
if (!outDir) throw new Error("Usage: try-future-styles.ts OUT_DIR [YEAR ...]");
const years = yearArgs.length > 0 ? yearArgs.map(Number) : DEFAULT_YEARS;
fs.mkdirSync(outDir, { recursive: true });

const places = JSON.parse(
  fs.readFileSync(path.join(process.cwd(), "src/data/places.json"), "utf8")
) as Place[];

interface Sample {
  year: string;
  coordinates: string;
  word: string;
  style: string;
  file: string | null;
  error?: string;
}

const samples = await Promise.all(
  years.map(async (year, i): Promise<Sample> => {
    const { coordinates } = randomArtOrigin(places);
    const word = WORDS[i % WORDS.length]!;
    const sample: Sample = { year: formatYear(year), coordinates, word, style: "", file: null };
    try {
      sample.style = await describeArtStyle({ coordinates, year });
      const response = await getOpenAIClient().images.generate({
        model: IMAGE_MODEL,
        prompt: buildPicturePrompt(word, sample.style),
        n: 1,
        size: "1024x1024",
        quality: "medium",
        output_format: "webp",
      });
      const b64 = response.data?.[0]?.b64_json;
      if (!b64) throw new Error("No image data");
      sample.file = `${year}-${word}.webp`;
      fs.writeFileSync(path.join(outDir, sample.file), Buffer.from(b64, "base64"));
    } catch (err) {
      sample.error = err instanceof Error ? err.message : String(err);
    }
    console.log(`${sample.year} @ ${coordinates} — ${word}\n  ${sample.style || sample.error}\n`);
    return sample;
  })
);

fs.writeFileSync(path.join(outDir, "samples.json"), JSON.stringify(samples, null, 2));
console.log(`Saved ${samples.filter((s) => s.file).length} pictures to ${outDir}`);
