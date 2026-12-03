"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useGame } from "@/hooks/useGame";
import { useSettings } from "@/hooks/useSettings";
import { pixelBlocks } from "@/lib/game/pixelate";
import { cleanLanguage, cleanTopic, gameChoices, urlWithChoices } from "@/lib/game/settings";
import type { FeedbackReason } from "@/lib/game/feedback";
import FeedbackModal from "./FeedbackModal";
import GameImage from "./GameImage";

import GameMessage from "./GameMessage";
import ShareButton from "./ShareButton";
import TileRack from "./TileRack";
import Footer from "./Footer";
import HelpModal from "./HelpModal";
import SettingsButton from "./SettingsButton";
import SettingsModal, { type WordChoices } from "./SettingsModal";

export default function GameContainer() {
  const { settings, updateSettings } = useSettings();
  const {
    state,
    startNewGame,
    submitGuess,
    checkAutoSubmit,
    skipGame,
    restartGame,
    shareGame,
    sharpenPicture,
    reportProblem,
  } = useGame({ pixelate: settings.pixelate });
  const [helpOpen, setHelpOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const searchParams = useSearchParams();
  const playing = gameChoices(searchParams, settings);
  const currentChoices: WordChoices = { language: playing.lang ?? "", topic: playing.topic ?? "" };
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  // Problems reported on the current game, so each shows as sent
  const [reported, setReported] = useState<{ gameId: string; reasons: FeedbackReason[] }>({
    gameId: "",
    reasons: [],
  });
  const reportedReasons = reported.gameId === state.gameId ? reported.reasons : [];

  const handleReport = useCallback(
    (reason: FeedbackReason) => {
      reportProblem(reason);
      setReported((r) => ({
        gameId: state.gameId,
        reasons: [...(r.gameId === state.gameId ? r.reasons : []), reason],
      }));
    },
    [reportProblem, state.gameId]
  );
  const [rackString, setRackString] = useState("");
  // The next picture is revealed pixel by pixel after "click to continue",
  // but swapped in at once after a skip
  const [revealNext, setRevealNext] = useState(false);
  const imageRef = useRef<HTMLImageElement>(null);
  const hasStarted = useRef(false);

  // Start first game on mount
  useEffect(() => {
    if (!hasStarted.current) {
      hasStarted.current = true;
      startNewGame();
    }
  }, [startNewGame]);

  const handleRackStringChange = useCallback(
    (rs: string) => {
      setRackString(rs);
    },
    []
  );

  const handleSubmit = useCallback(
    (rs: string) => {
      submitGuess(rs, false);
    },
    [submitGuess]
  );

  const handleVictoryClick = useCallback(() => {
    setRevealNext(true);
    startNewGame();
  }, [startNewGame]);

  // A new language or topic is saved, put in the URL (so share links and a
  // reload match), and starts a new puzzle in it
  const handleSettingsClose = (choices: WordChoices) => {
    setSettingsOpen(false);
    const language = cleanLanguage(choices.language);
    const topic = cleanTopic(choices.topic);
    if (language === cleanLanguage(currentChoices.language) && topic === cleanTopic(currentChoices.topic)) {
      return;
    }
    updateSettings({ language, topic });
    window.history.replaceState(
      window.history.state,
      "",
      urlWithChoices(window.location.href, { language, topic })
    );
    setRevealNext(false);
    restartGame();
  };

  const handleSkipClick = useCallback(() => {
    setRevealNext(false);
    skipGame();
  }, [skipGame]);

  const getMessage = (): { text: string; rainbow: boolean } => {
    switch (state.status) {
      case "loading":
        return { text: "Generating new game...", rainbow: true };
      case "checking":
        return { text: "Checking Answer", rainbow: true };
      case "error":
        return { text: state.errorMessage, rainbow: false };
      default:
        return { text: "", rainbow: false };
    }
  };

  const message = getMessage();
  const isPlaying = state.status === "playing";
  const isVictory = state.status === "victory";
  const showRack = isPlaying || state.status === "checking" || isVictory;
  // Pixelated only while the puzzle is being played, and only with the
  // "Blocky pictures" setting on (turning it off sharpens the picture at once)
  const blocks =
    settings.pixelate && (isPlaying || state.status === "checking")
      ? pixelBlocks(state.sharpenLevel)
      : null;

  return (
    <div id="game-area" className="max-w-lg mx-auto">
      <h1 id="gameTitle">Utu&apos;s Wild Words</h1>
      <SettingsButton onClick={() => setSettingsOpen(true)} />

      {state.picture && (
        <GameImage
          ref={imageRef}
          src={state.picture}
          isVictory={isVictory}
          compliment={state.compliment}
          onVictoryClick={handleVictoryClick}
          revealNext={revealNext}
          pixelBlocks={blocks}
          onSharpen={sharpenPicture}
        />
      )}

      {!state.picture && state.status === "loading" && (
        <div id="image-container">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            id="game-image"
            src="/utu-generating-game.png"
            alt="Generating game..."
          />
        </div>
      )}

      <GameMessage message={message.text} isRainbow={message.rainbow} />

      {isVictory && <ShareButton onShare={shareGame} />}

      {showRack && (
        <TileRack
          scramble={state.scramble}
          mismatches={state.mismatches}
          onRackStringChange={handleRackStringChange}
          onSubmit={handleSubmit}
          onAutoSubmit={checkAutoSubmit}
          disabled={!isPlaying}
          imageRef={imageRef}
        />
      )}

      <Footer
        score={state.score}
        clock={state.clock}
        solveSeconds={state.solveSeconds}
        onHelpClick={() => setHelpOpen(true)}
        onFeedbackClick={() => setFeedbackOpen(true)}
        showFeedback={Boolean(state.gameId) && state.status !== "loading"}
        onSkipClick={handleSkipClick}
        showSkip={isPlaying}
      />

      <HelpModal isOpen={helpOpen} onClose={() => setHelpOpen(false)} />
      {settingsOpen && (
        <SettingsModal
          settings={settings}
          current={currentChoices}
          onChange={updateSettings}
          onClose={handleSettingsClose}
        />
      )}
      <FeedbackModal
        isOpen={feedbackOpen}
        reported={reportedReasons}
        onReport={handleReport}
        onClose={() => setFeedbackOpen(false)}
      />
    </div>
  );
}
