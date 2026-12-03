"use client";

interface FeedbackButtonProps {
  onClick: () => void;
  visible: boolean;
}

export default function FeedbackButton({ onClick, visible }: FeedbackButtonProps) {
  return (
    <button
      id="feedback-button"
      onClick={onClick}
      aria-label="Report a problem with this puzzle"
      // Hidden rather than unmounted so the footer keeps its layout while loading
      style={{ visibility: visible ? "visible" : "hidden" }}
    >
      <svg viewBox="0 0 24 24" width="40" height="40" aria-hidden="true">
        <path d="M6 21V4" strokeWidth="2" strokeLinecap="round" fill="none" />
        <path d="M6 4h11l-2.5 4L17 12H6" strokeWidth="2" strokeLinejoin="round" />
      </svg>
    </button>
  );
}
