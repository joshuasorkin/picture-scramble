"use client";

import { useState } from "react";
import {
  LANGUAGES,
  MAX_TOPIC_LENGTH,
  cleanLanguage,
  cleanTopic,
  type Settings,
} from "@/lib/game/settings";

export interface WordChoices {
  language: string;
  topic: string;
}

interface SettingsModalProps {
  settings: Settings;
  // Language and topic being played now (from the URL or the saved settings)
  current: WordChoices;
  // Applies at once
  onChange: (change: Partial<Settings>) => void;
  // Language and topic apply on close, since changing them starts a new puzzle
  onClose: (choices: WordChoices) => void;
}

// Shown only while open, so each opening starts from what is being played
export default function SettingsModal({ settings, current, onChange, onClose }: SettingsModalProps) {
  const [language, setLanguage] = useState(current.language);
  const [topic, setTopic] = useState(current.topic);
  const close = () => onClose({ language, topic });
  const changed =
    cleanLanguage(language) !== cleanLanguage(current.language) ||
    cleanTopic(topic) !== cleanTopic(current.topic);
  // A language from a link that isn't in the list still shows as chosen
  const languages = LANGUAGES.some((l) => l.value === cleanLanguage(current.language))
    ? LANGUAGES
    : [...LANGUAGES, { value: current.language, label: current.language }];

  return (
    <div id="settingsOverlay" className="modal-overlay" onClick={close}>
      <div
        id="settingsContent"
        className="modal-content"
        role="dialog"
        aria-modal="true"
        aria-labelledby="settingsTitle"
        onClick={(e) => e.stopPropagation()}
      >
        <button className="modal-close" onClick={close} aria-label="Close">
          X
        </button>
        <h2 id="settingsTitle">Settings</h2>
        <ul className="settings-list">
          <li className="setting">
            <label htmlFor="setting-language" className="setting-label">
              Language
            </label>
            <select
              id="setting-language"
              className="setting-field"
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
            >
              {languages.map((l) => (
                <option key={l.value} value={l.value}>
                  {l.label}
                </option>
              ))}
            </select>
          </li>
          <li className="setting setting-stacked">
            <div className="setting-text">
              <label htmlFor="setting-topic" className="setting-label">
                Topic
              </label>
              <span className="setting-hint">Words about one theme, like animals or space.</span>
            </div>
            <input
              id="setting-topic"
              className="setting-field"
              type="text"
              value={topic}
              maxLength={MAX_TOPIC_LENGTH}
              placeholder="Any topic"
              enterKeyHint="done"
              autoComplete="off"
              onChange={(e) => setTopic(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") close();
              }}
            />
          </li>
          <li className="setting">
            <div className="setting-text">
              <span id="setting-pixelate-label" className="setting-label">
                Blocky pictures
              </span>
              <span className="setting-hint">
                Each picture starts blocky, and each tap to sharpen it costs 1 point.
              </span>
            </div>
            <button
              type="button"
              role="switch"
              className="setting-switch"
              aria-checked={settings.pixelate}
              aria-labelledby="setting-pixelate-label"
              onClick={() => onChange({ pixelate: !settings.pixelate })}
            >
              <span className="setting-switch-knob" />
            </button>
          </li>
        </ul>
        {changed && (
          <p className="settings-note" role="status">
            A new puzzle starts when you close settings.
          </p>
        )}
      </div>
    </div>
  );
}
