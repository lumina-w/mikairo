import { useSyncExternalStore } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export interface InstallPromptState {
  /** The browser offered its own install prompt (`beforeinstallprompt`, Chromium). */
  canPrompt: boolean;
  /** The app runs installed, or the browser reported it was just installed. */
  installed: boolean;
}

export type InstallOutcome = 'accepted' | 'dismissed' | 'unavailable';

let deferred: BeforeInstallPromptEvent | null = null;
let snapshot: InstallPromptState = { canPrompt: false, installed: false };
const listeners = new Set<() => void>();

function publish(patch: Partial<InstallPromptState>): void {
  snapshot = { ...snapshot, ...patch };
  for (const listener of listeners) listener();
}

/** The app opened from the home screen: the display mode, or Safari's own flag on iOS. */
export function isStandalone(win: Window = window): boolean {
  const standalone = (win.navigator as Navigator & { standalone?: boolean }).standalone;
  return standalone === true || win.matchMedia('(display-mode: standalone)').matches;
}

/** iPhone, iPod or iPad, also an iPad that reports a desktop Safari (iPadOS 13 and later). */
export function isIos(userAgent: string, maxTouchPoints: number): boolean {
  return (
    /iphone|ipad|ipod/i.test(userAgent) || (/macintosh/i.test(userAgent) && maxTouchPoints > 1)
  );
}

/**
 * Keeps the browser's install prompt for later (flow 20, decision 1). The event fires once, often
 * before the first screen mounts, so this runs at bootstrap. Returns a stop function.
 */
export function listenForInstallPrompt(win: Window = window): () => void {
  publish({ installed: isStandalone(win) });
  const onPrompt = (event: Event) => {
    event.preventDefault();
    deferred = event as BeforeInstallPromptEvent;
    publish({ canPrompt: true });
  };
  const onInstalled = () => {
    deferred = null;
    publish({ canPrompt: false, installed: true });
  };
  win.addEventListener('beforeinstallprompt', onPrompt);
  win.addEventListener('appinstalled', onInstalled);
  return () => {
    win.removeEventListener('beforeinstallprompt', onPrompt);
    win.removeEventListener('appinstalled', onInstalled);
  };
}

/** Opens the browser's install prompt; the event can be used once, so it is spent either way. */
export async function promptInstall(): Promise<InstallOutcome> {
  const event = deferred;
  if (!event) return 'unavailable';
  deferred = null;
  publish({ canPrompt: false });
  await event.prompt();
  const { outcome } = await event.userChoice;
  if (outcome === 'accepted') publish({ installed: true });
  return outcome;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useInstallPromptState(): InstallPromptState {
  return useSyncExternalStore(
    subscribe,
    () => snapshot,
    () => snapshot,
  );
}
