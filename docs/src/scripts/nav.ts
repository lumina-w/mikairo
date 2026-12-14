// Open and closed groups of the guide navigation. The sidebar and the bottom sheet share
// one remembered state per browser; the group of the current page always starts open.
const KEY = 'mikairo-docs-nav';

function readOpen(): string[] {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}
function saveOpen(ids: string[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(ids));
  } catch {
    // Storage can be blocked (private window); the menus still work for this visit.
  }
}

const navs = Array.from(document.querySelectorAll<HTMLElement>('[data-nav]'));
const groupsOf = (nav: HTMLElement) =>
  Array.from(nav.querySelectorAll<HTMLElement>('[data-group]'));

function setGroup(id: string, isOpen: boolean) {
  for (const nav of navs) {
    for (const g of groupsOf(nav)) {
      if (g.dataset.group !== id) continue;
      if (isOpen) g.setAttribute('data-open', '');
      else g.removeAttribute('data-open');
      g.querySelector('[data-group-toggle]')?.setAttribute('aria-expanded', String(isOpen));
    }
  }
}

function openIds(): string[] {
  const first = navs[0];
  return first
    ? groupsOf(first)
        .filter((g) => g.hasAttribute('data-open'))
        .map((g) => g.dataset.group ?? '')
    : [];
}

readOpen().forEach((id) => setGroup(id, true));
// Transitions only after the initial state, so nothing animates on load.
requestAnimationFrame(() => navs.forEach((n) => n.setAttribute('data-ready', '')));

navs.forEach((nav) => {
  nav.querySelectorAll<HTMLElement>('[data-group-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const g = btn.closest<HTMLElement>('[data-group]');
      if (!g?.dataset.group) return;
      setGroup(g.dataset.group, !g.hasAttribute('data-open'));
      saveOpen(openIds());
    });
  });
});
