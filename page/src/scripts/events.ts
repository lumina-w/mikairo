import { track } from '@/scripts/analytics';

/** Click analytics declared in the markup through data attributes. */
export function initEvents(): void {
  document.addEventListener('click', (e) => {
    const target = e.target instanceof Element ? e.target : null;
    if (!target) return;

    const cta = target.closest<HTMLElement>('[data-cta]');
    if (cta) track('waitlist_click', { location: cta.dataset.cta ?? '' });

    if (target.closest('[data-event="founder_portfolio_click"]')) track('founder_portfolio_click');

    const contact = target.closest<HTMLElement>('[data-event-channel]');
    if (contact) track('contact_click', { channel: contact.dataset.eventChannel ?? '' });

    const lang = target.closest<HTMLElement>('[data-lang-switch]');
    if (lang) {
      track('language_change', {
        from: lang.dataset.langFrom ?? '',
        to: lang.dataset.langSwitch ?? '',
        location: lang.dataset.langLocation ?? '',
      });
    }
  });
}
