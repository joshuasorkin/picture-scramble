"use client";

interface SettingsButtonProps {
  onClick: () => void;
}

export default function SettingsButton({ onClick }: SettingsButtonProps) {
  return (
    <button id="settings-button" onClick={onClick} aria-label="Settings">
      <svg viewBox="0 0 24 24" width="32" height="32" aria-hidden="true">
        <path
          // 8 teeth, symmetric about the center (12, 12) so the hole sits in the middle
          d="M19.19 9.53 L21.82 10.09 L21.82 13.91 L19.19 14.47 L18.83 15.33 L20.29 17.59 L17.59 20.29 L15.33 18.83 L14.47 19.19 L13.91 21.82 L10.09 21.82 L9.53 19.19 L8.67 18.83 L6.41 20.29 L3.71 17.59 L5.17 15.33 L4.81 14.47 L2.18 13.91 L2.18 10.09 L4.81 9.53 L5.17 8.67 L3.71 6.41 L6.41 3.71 L8.67 5.17 L9.53 4.81 L10.09 2.18 L13.91 2.18 L14.47 4.81 L15.33 5.17 L17.59 3.71 L20.29 6.41 L18.83 8.67Z"
          fill="none"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <circle cx="12" cy="12" r="3" fill="none" strokeWidth="1.8" />
      </svg>
    </button>
  );
}
