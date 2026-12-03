// @vitest-environment node
import { describe, it, expect } from "vitest";
import "@/../__tests__/helpers/setup";
import { Game } from "@/lib/db/models/game";
import { getSHA256Hash } from "@/lib/game/hash";
import {
  recordCheckError,
  recordFeedback,
  recordGameSolve,
  recordPullCheck,
  recordSharpen,
} from "@/lib/analytics/game-events";
import { getCheckStats } from "@/lib/analytics/checks";
import { getFeedbackReports } from "@/lib/analytics/feedback";

function createGame(fields: Record<string, unknown> = {}) {
  return Game.create({
    language: "English",
    solution: "apple",
    solutionHash: getSHA256Hash("apple"),
    scramble: "ppale",
    picture: "http://example.com/apple.webp",
    compliment: "Great job!",
    date_create: new Date(),
    ...fields,
  });
}

const TZ = "UTC";

describe("recordGameSolve", () => {
  it("records an automatic solve and how long its check took", async () => {
    const game = await createGame();
    await recordGameSolve(game.id, "apple", 30, 85);
    const updated = await Game.findById(game.id);
    expect(updated?.solvedBy).toBe("auto");
    expect(updated?.autoCheckMs).toBe(85);
  });
});

describe("recordPullCheck", () => {
  it("keeps the latest 20 timings", async () => {
    const game = await createGame();
    for (let ms = 1; ms <= 22; ms++) await recordPullCheck(game.id, ms);
    const updated = await Game.findById(game.id);
    expect(updated?.pullCheckMs).toHaveLength(20);
    expect(updated?.pullCheckMs?.[0]).toBe(3);
    expect(updated?.pullCheckMs?.[19]).toBe(22);
  });
});

describe("recordCheckError", () => {
  it("counts each failed check", async () => {
    const game = await createGame();
    await recordCheckError(game.id);
    await recordCheckError(game.id);
    expect((await Game.findById(game.id))?.autoCheckErrors).toBe(2);
  });
});

describe("recordSharpen", () => {
  it("counts taps until the round is solved", async () => {
    const game = await createGame();
    await recordSharpen(game.id);
    await recordSharpen(game.id);
    await Game.updateOne({ _id: game.id }, { date_solve: new Date() });
    expect(await recordSharpen(game.id)).toBe(false);
    expect((await Game.findById(game.id))?.sharpenCount).toBe(2);
  });
});

describe("recordFeedback", () => {
  it("records each reason once per game", async () => {
    const game = await createGame();
    expect(await recordFeedback(game.id, "not-a-word")).toBe(true);
    expect(await recordFeedback(game.id, "not-a-word")).toBe(false);
    expect(await recordFeedback(game.id, "too-hard")).toBe(true);
    const reasons = (await Game.findById(game.id))?.feedback?.map((f) => f.reason);
    expect(reasons).toEqual(["not-a-word", "too-hard"]);
  });
});

describe("getFeedbackReports", () => {
  it("groups reports by word and picture, most reported first", async () => {
    const a1 = await createGame();
    const a2 = await createGame();
    const b = await createGame({ solution: "table+", picture: "http://example.com/table.webp" });
    await recordFeedback(a1.id, "picture-not-useful");
    await recordFeedback(b.id, "non-letters");
    await recordFeedback(a2.id, "picture-not-useful");
    await recordFeedback(a2.id, "too-hard");
    const today = new Date().toISOString().slice(0, 10);

    const rows = await getFeedbackReports(today, today, TZ);

    expect(rows).toEqual([
      {
        word: "apple",
        language: "English",
        picture: "http://example.com/apple.webp",
        reports: 3,
        reasons: { "picture-not-useful": 2, "too-hard": 1 },
      },
      {
        word: "table+",
        language: "English",
        picture: "http://example.com/table.webp",
        reports: 1,
        reasons: { "non-letters": 1 },
      },
    ]);
  });

  it("leaves out reports outside the range", async () => {
    const game = await createGame({
      feedback: [{ reason: "offensive", date: new Date("2026-01-05T12:00:00Z") }],
    });
    expect(game.feedback).toHaveLength(1);
    expect(await getFeedbackReports("2026-01-06", "2026-01-07", TZ)).toEqual([]);
    expect(await getFeedbackReports("2026-01-05", "2026-01-05", TZ)).toHaveLength(1);
  });
});

describe("getCheckStats", () => {
  const day = "2026-03-10";
  const start = new Date(`${day}T15:00:00Z`);

  it("summarizes scrambles, check timings, missed checks and sharpening", async () => {
    // apple: 5 letters; 5, 3 and 1 out of place -> 0, 2 and 4 in place
    await createGame({ date_start: start, scrambleOutOfPlace: 5, date_solve: start, solvedBy: "auto", autoCheckMs: 40 });
    await createGame({ date_start: start, scrambleOutOfPlace: 3, date_solve: start, solvedBy: "pull", pullCheckMs: [300, 500] });
    await createGame({ date_start: start, scrambleOutOfPlace: 1, autoCheckErrors: 2, sharpenCount: 3, pixelated: true });
    // Older round without a recorded scramble (or setting), and one outside the range
    await createGame({ date_start: start, pixelated: false });
    await createGame({ date_start: new Date("2026-03-12T15:00:00Z"), scrambleOutOfPlace: 5 });

    const stats = await getCheckStats(day, day, TZ);

    expect(stats.scrambledRounds).toBe(3);
    expect(stats.averageOutOfPlace).toBe(3);
    expect(stats.averageLength).toBe(5);
    expect(stats.inPlace).toEqual([
      { letters: "0", rounds: 1 },
      { letters: "1", rounds: 0 },
      { letters: "2", rounds: 1 },
      { letters: "3+", rounds: 1 },
    ]);
    expect(stats.autoCheck).toEqual({ count: 1, median: 40, p90: 40 });
    expect(stats.pullCheck).toEqual({ count: 2, median: 300, p90: 500 });
    expect(stats.solved).toBe(2);
    expect(stats.solvedByPull).toBe(1);
    expect(stats.roundsWithCheckErrors).toBe(1);
    expect(stats.roundsSharpened).toBe(1);
    expect(stats.sharpenTaps).toBe(3);
    expect(stats.roundsUnpixelated).toBe(1);
  });

  it("is empty when nothing was played", async () => {
    const stats = await getCheckStats(day, day, TZ);
    expect(stats.scrambledRounds).toBe(0);
    expect(stats.autoCheck).toBeNull();
    expect(stats.pullCheck).toBeNull();
  });
});
