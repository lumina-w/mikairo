import { initConsent } from '@/scripts/consent';
import { initEvents } from '@/scripts/events';
import { initFaq } from '@/scripts/faq';
import { initMenu } from '@/scripts/menu';
import { initPricing } from '@/scripts/pricing';
import { initStickyBar } from '@/scripts/sticky-bar';
import { initTheme } from '@/scripts/theme';
import { initToc } from '@/scripts/toc';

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
