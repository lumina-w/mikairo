/** Highlights the legal section being read in the sticky table of contents. */
export function initToc(): void {
  const links = new Map<string, HTMLElement>();
  document.querySelectorAll<HTMLElement>('[data-toc-link]').forEach((a) => links.set(a.dataset.tocLink ?? '', a));
  const sections = document.querySelectorAll<HTMLElement>('[data-toc-section]');
  if (links.size === 0 || sections.length === 0 || !('IntersectionObserver' in window)) return;

  const setCurrent = (id: string) => {
    links.forEach((a, key) => {
      const on = key === id;
      a.classList.toggle('link--current', on);
      if (on) a.setAttribute('aria-current', 'true');
      else a.removeAttribute('aria-current');
    });
  };

  const observer = new IntersectionObserver(
    (entries) => {
      const visible = entries
        .filter((e) => e.isIntersecting)
        .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
      if (visible[0]) setCurrent(visible[0].target.id);
    },
    { rootMargin: '-110px 0px -60% 0px' },
  );
  sections.forEach((s) => observer.observe(s));
}
