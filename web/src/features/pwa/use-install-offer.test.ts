import { beforeEach, describe, expect, it } from 'vitest';
import {
  INSTALL_OFFER_KEY,
  INSTALL_OFFER_SNOOZE_MS,
  type InstallOfferInput,
  shouldOfferInstall,
  snoozeInstallOffer,
} from '@/features/pwa/use-install-offer';
import { db, wipeLocalData } from '@/shared/offline/db';

const now = new Date('2026-12-20T15:00:00Z');
const base: InstallOfferInput = {
  installed: false,
  canPrompt: true,
  ios: false,
  hasLog: true,
  dismissedAt: undefined,
  now,
};

beforeEach(async () => {
  await wipeLocalData();
});

describe('install offer (flow 20, decision 1)', () => {
  it('shows after the first log when the browser can install the app', () => {
    expect(shouldOfferInstall(base)).toBe(true);
    expect(shouldOfferInstall({ ...base, canPrompt: false, ios: true })).toBe(true);
  });

  it('never shows before a log, once installed, or where the app cannot be installed', () => {
    expect(shouldOfferInstall({ ...base, hasLog: false })).toBe(false);
    expect(shouldOfferInstall({ ...base, installed: true })).toBe(false);
    expect(shouldOfferInstall({ ...base, canPrompt: false })).toBe(false);
  });

  it('stays away for 30 days after Not now', () => {
    const at = (ms: number) => new Date(now.getTime() - ms).toISOString();
    expect(shouldOfferInstall({ ...base, dismissedAt: at(1000) })).toBe(false);
    expect(shouldOfferInstall({ ...base, dismissedAt: at(INSTALL_OFFER_SNOOZE_MS - 1) })).toBe(
      false,
    );
    expect(shouldOfferInstall({ ...base, dismissedAt: at(INSTALL_OFFER_SNOOZE_MS) })).toBe(true);
  });

  it('stores Not now on this device', async () => {
    await snoozeInstallOffer(now);
    expect((await db.ui_state.get(INSTALL_OFFER_KEY))?.value).toBe(now.toISOString());
  });
});
