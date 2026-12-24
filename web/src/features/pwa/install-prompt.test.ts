import { describe, expect, it } from 'vitest';
import {
  isIos,
  isStandalone,
  listenForInstallPrompt,
  promptInstall,
} from '@/features/pwa/install-prompt';

function installEvent(outcome: 'accepted' | 'dismissed') {
  const event = new Event('beforeinstallprompt', { cancelable: true });
  let prompted = 0;
  Object.assign(event, {
    prompt: () => {
      prompted += 1;
      return Promise.resolve();
    },
    userChoice: Promise.resolve({ outcome }),
  });
  return { event, prompted: () => prompted };
}

describe('install prompt (flow 20, decision 1)', () => {
  it('tells iPhone, iPad and an iPad that reports a desktop Safari', () => {
    expect(isIos('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', 5)).toBe(true);
    expect(isIos('Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X)', 5)).toBe(true);
    expect(isIos('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 5)).toBe(true);
    expect(isIos('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 0)).toBe(false);
    expect(isIos('Mozilla/5.0 (Linux; Android 14; Pixel 7)', 5)).toBe(false);
  });

  it('reads the standalone display mode and the Safari flag', () => {
    const fake = (standalone: boolean | undefined, matches: boolean) =>
      ({
        navigator: { standalone },
        matchMedia: () => ({ matches }),
      }) as unknown as Window;
    expect(isStandalone(fake(undefined, false))).toBe(false);
    expect(isStandalone(fake(undefined, true))).toBe(true);
    expect(isStandalone(fake(true, false))).toBe(true);
  });

  it('keeps the browser prompt, spends it once and reports the choice', async () => {
    const stop = listenForInstallPrompt(window);
    expect(await promptInstall()).toBe('unavailable');
    const { event, prompted } = installEvent('dismissed');
    window.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
    expect(await promptInstall()).toBe('dismissed');
    expect(prompted()).toBe(1);
    expect(await promptInstall()).toBe('unavailable');
    stop();
  });

  it('marks the app installed when the person accepts', async () => {
    const stop = listenForInstallPrompt(window);
    window.dispatchEvent(installEvent('accepted').event);
    expect(await promptInstall()).toBe('accepted');
    stop();
  });
});
