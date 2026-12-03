import { Game } from "@/lib/db/models/game";
import { addDays } from "@/lib/analytics/dates";
import { latencySummary } from "@/lib/analytics/latency";

export interface LatencyStats {
  count: number;
  median: number;
  p90: number;
}

export interface CheckStats {
  // Rounds shown in the range that recorded letters out of place at the start
  scrambledRounds: number;
  averageOutOfPlace: number;
  averageLength: number;
  // Rounds by how many letters were already in their solved place at the start
  inPlace: { letters: string; rounds: number }[];
  // Tile drop that solved the round -> solve on screen
  autoCheck: LatencyStats | null;
  // Release of the rack over the picture -> answer on screen
  pullCheck: LatencyStats | null;
  solved: number;
  // Solves that came from a pull; the check after the last tile drop missed them
  solvedByPull: number;
  // Rounds where checking the tiles after a drop failed in the browser
  roundsWithCheckErrors: number;
  // Rounds where the player sharpened the picture at least once, and the taps
  roundsSharpened: number;
  sharpenTaps: number;
  // Rounds started with the "Blocky pictures" setting off
  roundsUnpixelated: number;
}

// The most letters already in place counted separately; more are grouped
const IN_PLACE_GROUPS = 3;

interface RoundRow {
  solution: string;
  scrambleOutOfPlace?: number;
  date_solve?: Date;
  solvedBy?: string;
  autoCheckMs?: number;
  pullCheckMs?: number[];
  autoCheckErrors?: number;
  sharpenCount?: number;
  pixelated?: boolean;
}

// How the answer checks and the starting scramble behaved for the rounds
// shown from `from` to `to` (inclusive, YYYY-MM-DD in `timezone`).
export async function getCheckStats(
  from: string,
  to: string,
  timezone: string
): Promise<CheckStats> {
  // A UTC window wide enough to cover any timezone; exact day bounds are
  // applied after converting to local days.
  const rounds = await Game.aggregate<RoundRow>([
    {
      $match: {
        date_start: {
          $gte: new Date(`${addDays(from, -1)}T00:00:00Z`),
          $lt: new Date(`${addDays(to, 2)}T00:00:00Z`),
        },
      },
    },
    {
      $match: {
        $expr: {
          $let: {
            vars: { day: { $dateToString: { format: "%Y-%m-%d", date: "$date_start", timezone } } },
            in: { $and: [{ $gte: ["$$day", from] }, { $lte: ["$$day", to] }] },
          },
        },
      },
    },
    {
      $project: {
        _id: 0,
        solution: 1,
        scrambleOutOfPlace: 1,
        date_solve: 1,
        solvedBy: 1,
        autoCheckMs: 1,
        pullCheckMs: 1,
        autoCheckErrors: 1,
        sharpenCount: 1,
        pixelated: 1,
      },
    },
  ]);

  const scrambled = rounds.filter((r) => typeof r.scrambleOutOfPlace === "number");
  const inPlaceCounts = new Array<number>(IN_PLACE_GROUPS + 1).fill(0);
  let outOfPlace = 0;
  let letters = 0;
  for (const r of scrambled) {
    const length = [...r.solution].length;
    const inPlace = Math.max(0, length - r.scrambleOutOfPlace!);
    inPlaceCounts[Math.min(inPlace, IN_PLACE_GROUPS)]!++;
    outOfPlace += r.scrambleOutOfPlace!;
    letters += length;
  }

  const average = (n: number) => (scrambled.length ? n / scrambled.length : 0);
  const solvedRounds = rounds.filter((r) => r.date_solve);

  return {
    scrambledRounds: scrambled.length,
    averageOutOfPlace: average(outOfPlace),
    averageLength: average(letters),
    inPlace: inPlaceCounts.map((n, i) => ({
      letters: i === IN_PLACE_GROUPS ? `${i}+` : String(i),
      rounds: n,
    })),
    autoCheck: latencySummary(
      rounds.flatMap((r) => (typeof r.autoCheckMs === "number" ? [r.autoCheckMs] : []))
    ),
    pullCheck: latencySummary(rounds.flatMap((r) => r.pullCheckMs ?? [])),
    solved: solvedRounds.length,
    solvedByPull: solvedRounds.filter((r) => r.solvedBy === "pull").length,
    roundsWithCheckErrors: rounds.filter((r) => (r.autoCheckErrors ?? 0) > 0).length,
    roundsSharpened: rounds.filter((r) => (r.sharpenCount ?? 0) > 0).length,
    sharpenTaps: rounds.reduce((n, r) => n + (r.sharpenCount ?? 0), 0),
    roundsUnpixelated: rounds.filter((r) => r.pixelated === false).length,
  };
}
