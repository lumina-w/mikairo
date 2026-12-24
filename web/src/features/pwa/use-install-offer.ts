import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { isIos, promptInstall, useInstallPromptState } from '@/features/pwa/install-prompt';
import { db } from '@/shared/offline/db';

/** `ui_state` key of the moment "Not now" was chosen on this device. */
export const INSTALL_OFFER_KEY = 'install_offer_dismissed_at';
export const INSTALL_OFFER_SNOOZE_MS = 30 * 24 * 60 * 60 * 1000;

export interface InstallOfferInput {
  installed: boolean;
  canPrompt: boolean;
  ios: boolean;
  /** The person has logged at least once on this device. */
  hasLog: boolean;
  /** ISO instant of the last "Not now", if any. */
  dismissedAt: string | undefined;
  now: Date;
}

/**
 * Flow 20, decision 1: the offer shows on Today after the first log, while the app is not
 * installed and the browser can install it (or the device is iOS), and "Not now" hides it for
 * 30 days on this device.
 */
export function shouldOfferInstall(input: InstallOfferInput): boolean {
  if (input.installed || !input.hasLog) return false;
  if (!input.canPrompt && !input.ios) return false;
  if (!input.dismissedAt) return true;
  return input.now.getTime() - new Date(input.dismissedAt).getTime() >= INSTALL_OFFER_SNOOZE_MS;
}

async function hasAnyLog(): Promise<boolean> {
  return Boolean(await db.habit_logs.filter((log) => !log.is_deleted).first());
}

async function dismissedAt(): Promise<string | undefined> {
  const value = (await db.ui_state.get(INSTALL_OFFER_KEY))?.value;
  return typeof value === 'string' ? value : undefined;
}

/** Hides the offer for 30 days from now. */
export async function snoozeInstallOffer(now: Date = new Date()): Promise<void> {
  await db.ui_state.put({ key: INSTALL_OFFER_KEY, value: now.toISOString() });
}

/** The install offer of Today: whether it shows, and what Install and Not now do. */
export function useInstallOffer() {
  const { canPrompt, installed } = useInstallPromptState();
  const ios = isIos(navigator.userAgent, navigator.maxTouchPoints);
  const state = useLiveQuery(async () => ({
    hasLog: await hasAnyLog(),
    dismissedAt: await dismissedAt(),
  }));
  const [iosSheetOpen, setIosSheetOpen] = useState(false);
  const show =
    !iosSheetOpen &&
    state !== undefined &&
    shouldOfferInstall({ installed, canPrompt, ios, ...state, now: new Date() });
  return {
    show,
    iosSheetOpen,
    install: async () => {
      // Safari on iOS has no install prompt: the sheet explains the steps.
      if (ios) {
        setIosSheetOpen(true);
        return;
      }
      // A dismissed browser prompt counts as "Not now"; an accepted one marks the app installed.
      if ((await promptInstall()) === 'dismissed') await snoozeInstallOffer();
    },
    notNow: () => snoozeInstallOffer(),
    // The steps were read: the offer stays away like after "Not now".
    closeIosSheet: async () => {
      await snoozeInstallOffer();
      setIosSheetOpen(false);
    },
  };
}
