import { Game } from "@/lib/db/models/game";
import type { FeedbackReason } from "@/lib/game/feedback";

// A round starts when a game is shown to a player. Preloaded games that are
// never shown keep no date_start, so they are not counted as rounds.
// Only the first start counts, so a replayed event cannot move a round to
// another visitor or day. `pixelated` is the player's "Blocky pictures"
// setting when the round started (unset from clients that don't send it).
export async function recordGameStart(
  gameId: string,
  visitorId: string,
  visitId: string,
  pixelated?: boolean
): Promise<boolean> {
  const result = await Game.updateOne(
    { _id: gameId, date_start: { $exists: false } },
    { date_start: new Date(), visitorId, visitId, pixelated }
  );
  return result.modifiedCount > 0;
}

// Auto-submitted solves are detected client-side, so the server only hears
// about them here. The solution is checked so a solve cannot be faked.
// solveSeconds comes from the client's timer and is not checked.
// checkMs is how long the solving tile drop took to show the solve.
export async function recordGameSolve(
  gameId: string,
  solution: string,
  solveSeconds?: number,
  checkMs?: number
): Promise<boolean> {
  const result = await Game.updateOne(
    { _id: gameId, solution, date_solve: { $exists: false } },
    { date_solve: new Date(), solveSeconds, solvedBy: "auto", autoCheckMs: checkMs }
  );
  return result.modifiedCount > 0;
}

// Each tap of the Share button counts, including repeat shares of one game.
export async function recordGameShare(gameId: string): Promise<boolean> {
  const result = await Game.updateOne({ _id: gameId }, { $inc: { shareCount: 1 } });
  return result.modifiedCount > 0;
}

// The player hid the page (switched tabs, minimized, or closed it) during an
// unsolved round. activeSeconds is the visible time so far, from the client.
export async function recordGameHide(
  gameId: string,
  activeSeconds?: number
): Promise<boolean> {
  const result = await Game.updateOne(
    {
      _id: gameId,
      date_start: { $exists: true },
      date_solve: { $exists: false },
      date_skip: { $exists: false },
    },
    { $set: { date_hidden: new Date(), activeSeconds }, $inc: { hideCount: 1 } }
  );
  return result.modifiedCount > 0;
}

// The player tapped Skip on an unsolved round. Only the first skip counts.
export async function recordGameSkip(
  gameId: string,
  activeSeconds?: number
): Promise<boolean> {
  const result = await Game.updateOne(
    {
      _id: gameId,
      date_start: { $exists: true },
      date_solve: { $exists: false },
      date_skip: { $exists: false },
    },
    { date_skip: new Date(), activeSeconds }
  );
  return result.modifiedCount > 0;
}

// Most pull-to-check timings kept per game
const PULL_CHECKS_KEPT = 20;

// One pull-to-check: from releasing the rack over the picture to the answer
// on screen, measured by the client.
export async function recordPullCheck(gameId: string, ms: number): Promise<boolean> {
  const result = await Game.updateOne(
    { _id: gameId },
    { $push: { pullCheckMs: { $each: [ms], $slice: -PULL_CHECKS_KEPT } } }
  );
  return result.modifiedCount > 0;
}

// The browser failed to check the tiles after a drop (e.g. no Web Crypto),
// so a correct arrangement would not be solved automatically.
export async function recordCheckError(gameId: string): Promise<boolean> {
  const result = await Game.updateOne({ _id: gameId }, { $inc: { autoCheckErrors: 1 } });
  return result.modifiedCount > 0;
}

// The player tapped the pixelated picture to sharpen it. Only taps before
// the solve count.
export async function recordSharpen(gameId: string): Promise<boolean> {
  const result = await Game.updateOne(
    { _id: gameId, date_solve: { $exists: false } },
    { $inc: { sharpenCount: 1 } }
  );
  return result.modifiedCount > 0;
}

// A problem the player reported with the puzzle. Each reason counts once per
// game, however often it is tapped.
export async function recordFeedback(
  gameId: string,
  reason: FeedbackReason
): Promise<boolean> {
  const result = await Game.updateOne(
    { _id: gameId, "feedback.reason": { $ne: reason } },
    { $push: { feedback: { reason, date: new Date() } } }
  );
  return result.modifiedCount > 0;
}
