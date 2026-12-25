import {
  configureAnalytics,
  disableAnalytics,
  enableAnalytics,
  isAnalyticsAvailable,
  track,
} from '@/scripts/analytics';
import { readConsent, writeConsent } from '@/scripts/consent-store';

type Origin = 'banner' | 'footer';

/** Cookie banner and preferences panel (see CookieConsent.astro). */
export function initConsent(): void {
  const root = document.querySelector<HTMLElement>('[data-consent]');
  if (!root) return;
  const banner = root.querySelector<HTMLElement>('[data-consent-banner]');
  const prefs = root.querySelector<HTMLElement>('[data-consent-prefs]');
  const analyticsSwitch = root.querySelector<HTMLButtonElement>('[data-consent-analytics]');
  const closeBtn = root.querySelector<HTMLButtonElement>('[data-consent-close]');
  if (!banner || !prefs || !analyticsSwitch || !closeBtn) return;

  configureAnalytics(root.dataset.analyticsId ?? '');
  let origin: Origin = 'banner';
  let opener: HTMLElement | null = null;

  const footerOpeners = () => document.querySelectorAll<HTMLElement>('[data-cookie-open]');
  const setSwitch = (on: boolean) => analyticsSwitch.setAttribute('aria-checked', String(on));

  const showBanner = (show: boolean) => {
    banner.hidden = !show;
  };

  const openPrefs = (from: Origin, trigger: HTMLElement | null) => {
    origin = from;
    opener = trigger;
    prefs.classList.toggle('prefs--footer', from === 'footer');
    closeBtn.setAttribute('aria-label', closeBtn.dataset[from === 'footer' ? 'labelFooter' : 'labelBanner'] ?? '');
    setSwitch(readConsent()?.analytics ?? false);
    showBanner(false);
    prefs.hidden = false;
    footerOpeners().forEach((b) => b.setAttribute('aria-expanded', String(from === 'footer')));
    closeBtn.focus();
    track('cookies_open', { analytics: readConsent()?.analytics ?? false });
  };

  const closePrefs = () => {
    prefs.hidden = true;
    footerOpeners().forEach((b) => b.setAttribute('aria-expanded', 'false'));
    if (origin === 'banner' && !readConsent()) {
      showBanner(true);
      banner.querySelector<HTMLElement>('[data-consent-configure]')?.focus();
    } else {
      opener?.focus();
    }
  };

  const decide = (analytics: boolean, event: string) => {
    writeConsent(analytics);
    if (analytics) enableAnalytics();
    else disableAnalytics();
    prefs.hidden = true;
    showBanner(false);
    footerOpeners().forEach((b) => b.setAttribute('aria-expanded', 'false'));
    track(event, { analytics });
  };

  root.querySelector('[data-consent-accept]')?.addEventListener('click', () => decide(true, 'cookies_accept'));
  root
    .querySelectorAll('[data-consent-reject]')
    .forEach((b) => b.addEventListener('click', () => decide(false, 'cookies_reject')));
  root
    .querySelector('[data-consent-save]')
    ?.addEventListener('click', () => decide(analyticsSwitch.getAttribute('aria-checked') === 'true', 'cookies_save'));
  root
    .querySelector<HTMLElement>('[data-consent-configure]')
    ?.addEventListener('click', (e) => openPrefs('banner', e.currentTarget as HTMLElement));
  analyticsSwitch.addEventListener('click', () => setSwitch(analyticsSwitch.getAttribute('aria-checked') !== 'true'));
  closeBtn.addEventListener('click', closePrefs);
  prefs.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closePrefs();
  });
  footerOpeners().forEach((b) => b.addEventListener('click', () => openPrefs('footer', b)));

  const saved = readConsent();
  if (saved?.analytics) enableAnalytics();
  // Without an analytics id there is nothing to consent to, so no banner.
  if (!saved && isAnalyticsAvailable()) showBanner(true);
}
