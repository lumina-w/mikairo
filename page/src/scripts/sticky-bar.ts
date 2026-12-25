/**
 * Mobile waitlist bar: shown once the hero CTA has scrolled out of view, so
 * two CTAs are never on screen at the same time.
 */
export function initStickyBar(): void {
  const bar = document.querySelector<HTMLElement>('[data-sticky-bar]');
  const heroCta = document.querySelector<HTMLElement>('[data-hero-cta]');
  if (!bar || !heroCta || !('IntersectionObserver' in window)) return;
  const link = bar.querySelector<HTMLAnchorElement>('a');

  const setVisible = (visible: boolean) => {
    bar.classList.toggle('bar--visible', visible);
    bar.setAttribute('aria-hidden', String(!visible));
    link?.setAttribute('tabindex', visible ? '0' : '-1');
  };

  new IntersectionObserver(([entry]) => {
    if (!entry) return;
    setVisible(!entry.isIntersecting && entry.boundingClientRect.top < 0);
  }).observe(heroCta);
}
