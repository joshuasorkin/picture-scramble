"use client";

import { FEEDBACK_REASONS, type FeedbackReason } from "@/lib/game/feedback";

interface FeedbackModalProps {
  isOpen: boolean;
  // Reasons already sent for the current puzzle
  reported: FeedbackReason[];
  onReport: (reason: FeedbackReason) => void;
  onClose: () => void;
}

export default function FeedbackModal({ isOpen, reported, onReport, onClose }: FeedbackModalProps) {
  if (!isOpen) return null;

  return (
    <div id="feedbackOverlay" className="modal-overlay" onClick={onClose}>
      <div
        id="feedbackContent"
        className="modal-content"
        role="dialog"
        aria-modal="true"
        aria-labelledby="feedbackTitle"
        onClick={(e) => e.stopPropagation()}
      >
        <button className="modal-close" onClick={onClose} aria-label="Close">
          X
        </button>
        <h2 id="feedbackTitle">What&apos;s wrong with this puzzle?</h2>
        <p className="feedback-note">
          {reported.length > 0 ? "Thanks! Tap any others that apply." : "Tap all that apply."}
        </p>
        <ul id="feedback-reasons">
          {FEEDBACK_REASONS.map((r) => {
            const sent = reported.includes(r.id);
            return (
              <li key={r.id}>
                <button
                  className="feedback-reason"
                  onClick={() => onReport(r.id)}
                  disabled={sent}
                  aria-pressed={sent}
                >
                  {sent ? "✓ " : ""}
                  {r.label}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
