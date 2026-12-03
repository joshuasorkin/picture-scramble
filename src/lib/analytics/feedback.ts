import { Game } from "@/lib/db/models/game";
import { addDays } from "@/lib/analytics/dates";
import type { FeedbackReason } from "@/lib/game/feedback";

export interface FeedbackRow {
  word: string;
  language: string;
  picture: string;
  reports: number;
  reasons: Partial<Record<FeedbackReason, number>>;
}

// Most rows returned, most reported first
const FEEDBACK_ROWS_LIMIT = 50;

// Problems players reported from `from` to `to` (inclusive, YYYY-MM-DD in
// `timezone`), grouped by word and picture, most reported first. A word with
// several pictures has a row for each, so a bad picture stands out from a bad
// word.
export async function getFeedbackReports(
  from: string,
  to: string,
  timezone: string
): Promise<FeedbackRow[]> {
  const window = {
    $gte: new Date(`${addDays(from, -1)}T00:00:00Z`),
    $lt: new Date(`${addDays(to, 2)}T00:00:00Z`),
  };

  const rows = await Game.aggregate<{
    _id: { word: string; language: string; picture: string };
    reports: number;
    reasons: FeedbackReason[];
  }>([
    { $match: { "feedback.date": window } },
    { $unwind: "$feedback" },
    {
      $match: {
        $expr: {
          $let: {
            vars: {
              day: { $dateToString: { format: "%Y-%m-%d", date: "$feedback.date", timezone } },
            },
            in: { $and: [{ $gte: ["$$day", from] }, { $lte: ["$$day", to] }] },
          },
        },
      },
    },
    {
      $group: {
        _id: { word: "$solution", language: "$language", picture: "$picture" },
        reports: { $sum: 1 },
        reasons: { $push: "$feedback.reason" },
      },
    },
    { $sort: { reports: -1, "_id.word": 1 } },
    { $limit: FEEDBACK_ROWS_LIMIT },
  ]);

  return rows.map(({ _id, reports, reasons }) => {
    const counts: Partial<Record<FeedbackReason, number>> = {};
    for (const reason of reasons) counts[reason] = (counts[reason] ?? 0) + 1;
    return { ..._id, reports, reasons: counts };
  });
}
