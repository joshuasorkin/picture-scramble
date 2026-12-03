import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { connectToDatabase } from "@/lib/db/connection";
import {
  recordCheckError,
  recordFeedback,
  recordGameHide,
  recordGameShare,
  recordGameSkip,
  recordGameStart,
  recordGameSolve,
  recordPullCheck,
  recordSharpen,
} from "@/lib/analytics/game-events";
import { reportedMs } from "@/lib/analytics/reported-ms";
import { FEEDBACK_REASON_IDS } from "@/lib/game/feedback";
import { reportedSeconds } from "@/lib/analytics/reported-seconds";
import { touchVisit } from "@/lib/analytics/visits";

const VISITOR_COOKIE = "vid";
const VISITOR_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

const gameId = z.string().regex(/^[0-9a-f]{24}$/);

const bodySchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("visit"),
    referrer: z.string().max(2048).optional(),
    utmSource: z.string().max(100).optional(),
  }),
  z.object({ type: z.literal("start"), gameId, pixelated: z.boolean().optional() }),
  z.object({
    type: z.literal("solve"),
    gameId,
    solution: z.string().min(1),
    solveSeconds: reportedSeconds,
    checkMs: reportedMs,
  }),
  z.object({ type: z.literal("share"), gameId }),
  z.object({ type: z.literal("hide"), gameId, activeSeconds: reportedSeconds }),
  z.object({ type: z.literal("skip"), gameId, activeSeconds: reportedSeconds }),
  z.object({ type: z.literal("pullCheck"), gameId, ms: z.number().int().min(0).max(10 * 60 * 1000) }),
  z.object({ type: z.literal("checkError"), gameId }),
  z.object({ type: z.literal("sharpen"), gameId }),
  z.object({ type: z.literal("feedback"), gameId, reason: z.enum(FEEDBACK_REASON_IDS) }),
]);

// Keep only the referring site's hostname, and only when it is another site.
function referrerHost(referrer: string | undefined, ownHost: string): string | undefined {
  if (!referrer) return undefined;
  try {
    const host = new URL(referrer).hostname;
    return host && host !== ownHost ? host : undefined;
  } catch {
    return undefined;
  }
}

export async function POST(request: NextRequest) {
  try {
    const parseResult = bodySchema.safeParse(await request.json().catch(() => null));
    if (!parseResult.success) {
      return NextResponse.json({ error: "Invalid event" }, { status: 400 });
    }
    const event = parseResult.data;

    await connectToDatabase();

    // Anonymous visitor id: a random UUID kept in a first-party cookie.
    const existing = request.cookies.get(VISITOR_COOKIE)?.value;
    const visitorId = z.uuid().safeParse(existing).success
      ? existing!
      : crypto.randomUUID();

    if (event.type === "visit") {
      await touchVisit(visitorId, {
        referrer: referrerHost(event.referrer, request.nextUrl.hostname),
        utmSource: event.utmSource || undefined,
      });
    } else if (event.type === "start") {
      const visit = await touchVisit(visitorId);
      await recordGameStart(event.gameId, visitorId, visit.id, event.pixelated);
    } else if (event.type === "solve") {
      await touchVisit(visitorId);
      await recordGameSolve(event.gameId, event.solution, event.solveSeconds, event.checkMs);
    } else if (event.type === "share") {
      await touchVisit(visitorId);
      await recordGameShare(event.gameId);
    } else if (event.type === "hide") {
      await touchVisit(visitorId);
      await recordGameHide(event.gameId, event.activeSeconds);
    } else if (event.type === "skip") {
      await touchVisit(visitorId);
      await recordGameSkip(event.gameId, event.activeSeconds);
    } else if (event.type === "pullCheck") {
      await recordPullCheck(event.gameId, event.ms);
    } else if (event.type === "checkError") {
      await recordCheckError(event.gameId);
    } else if (event.type === "sharpen") {
      await touchVisit(visitorId);
      await recordSharpen(event.gameId);
    } else {
      await touchVisit(visitorId);
      await recordFeedback(event.gameId, event.reason);
    }

    const response = new NextResponse(null, { status: 204 });
    response.cookies.set(VISITOR_COOKIE, visitorId, {
      maxAge: VISITOR_COOKIE_MAX_AGE,
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
    });
    return response;
  } catch (error) {
    console.error("Error recording game event:", error);
    return NextResponse.json(
      { error: "Error recording game event" },
      { status: 500 }
    );
  }
}
