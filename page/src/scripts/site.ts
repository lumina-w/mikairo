import { initConsent } from './consent';
import { initEvents } from './events';
import { initFaq } from './faq';
import { initMenu } from './menu';
import { initPricing } from './pricing';
import { initStickyBar } from './sticky-bar';
import { initTheme } from './theme';
import { initToc } from './toc';

/** Single entry point; every module is a no-op on pages without its markup. */
export function initSite(): void {
  initConsent();
  initTheme();
  initMenu();
  initFaq();
  initPricing();
  initStickyBar();
  initToc();
  initEvents();
}
