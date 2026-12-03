// Problems a player can report about a puzzle, in the order they are listed
export const FEEDBACK_REASONS = [
  { id: "not-a-word", label: "Not a real word" },
  { id: "picture-not-useful", label: "The picture doesn't help" },
  { id: "too-hard", label: "Too difficult" },
  { id: "offensive", label: "Offensive picture" },
  { id: "non-letters", label: "Word has characters that aren't letters" },
  { id: "text-in-picture", label: "The picture has writing in it" },
] as const;

export type FeedbackReason = (typeof FEEDBACK_REASONS)[number]["id"];

export const FEEDBACK_REASON_IDS = FEEDBACK_REASONS.map((r) => r.id) as [
  FeedbackReason,
  ...FeedbackReason[],
];
