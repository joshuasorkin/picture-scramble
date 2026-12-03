"use client";

import { useCallback, useSyncExternalStore } from "react";
import {
  DEFAULT_SETTINGS,
  SETTINGS_STORAGE_KEY,
  parseSettings,
  type Settings,
} from "@/lib/game/settings";

// The saved settings JSON, read from localStorage once and then kept here, so
// a change still applies for this page when storage is blocked or full
let savedRaw: string | null | undefined;
let snapshot: { raw: string | null; settings: Settings } | null = null;
const listeners = new Set<() => void>();

function readStorage(): string | null {
  try {
    return window.localStorage.getItem(SETTINGS_STORAGE_KEY);
  } catch {
    return null;
  }
}

function getSnapshot(): Settings {
  if (savedRaw === undefined) savedRaw = readStorage();
  if (snapshot?.raw !== savedRaw) snapshot = { raw: savedRaw, settings: parseSettings(savedRaw) };
  return snapshot.settings;
}

// The current settings, read outside React (e.g. when a game is fetched,
// which can happen before the first render with saved settings)
export function readSettings(): Settings {
  return getSnapshot();
}

// The server render (and hydration) uses the defaults; saved settings apply
// right after
function getServerSnapshot(): Settings {
  return DEFAULT_SETTINGS;
}

function notify(): void {
  listeners.forEach((listener) => listener());
}

// A change made in another tab
function onStorage(event: StorageEvent): void {
  if (event.key !== SETTINGS_STORAGE_KEY) return;
  savedRaw = event.newValue;
  notify();
}

function subscribe(listener: () => void): () => void {
  if (listeners.size === 0) window.addEventListener("storage", onStorage);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) window.removeEventListener("storage", onStorage);
  };
}

export function useSettings() {
  const settings = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const updateSettings = useCallback((change: Partial<Settings>) => {
    const raw = JSON.stringify({ ...getSnapshot(), ...change });
    savedRaw = raw;
    try {
      window.localStorage.setItem(SETTINGS_STORAGE_KEY, raw);
    } catch {
      // Storage blocked or full: the change still lasts until the page closes
    }
    notify();
  }, []);

  return { settings, updateSettings };
}
