"use client";

import HelpButton from "./HelpButton";
import FeedbackButton from "./FeedbackButton";
import ScoreDisplay from "./ScoreDisplay";
import SkipButton from "./SkipButton";
import Timer from "./Timer";
import type { Clock } from "@/lib/game/clock";

interface FooterProps {
  score: number;
  clock: Clock | null;
  solveSeconds: number | null;
  onHelpClick: () => void;
  onFeedbackClick: () => void;
  showFeedback: boolean;
  onSkipClick: () => void;
  showSkip: boolean;
}

export default function Footer({
  score,
  clock,
  solveSeconds,
  onHelpClick,
  onFeedbackClick,
  showFeedback,
  onSkipClick,
  showSkip,
}: FooterProps) {
  return (
    <div id="footer">
      <div id="footer-buttons">
        <HelpButton onClick={onHelpClick} />
        <FeedbackButton onClick={onFeedbackClick} visible={showFeedback} />
      </div>
      <ScoreDisplay score={score}>
        <Timer clock={clock} solveSeconds={solveSeconds} />
      </ScoreDisplay>
      <SkipButton onClick={onSkipClick} visible={showSkip} />
    </div>
  );
}
